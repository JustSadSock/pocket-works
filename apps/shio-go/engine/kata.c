// Fixed-shape g170 b6c96 inference. All arrays are bounded and owned by one
// worker. Four output channels share each 16-point input tile.
typedef float vec __attribute__((vector_size(16), aligned(1)));
#define API(name) __attribute__((export_name(#name)))
#include "ownership.h"
#define MAX 361
#define STEP 368
#define PITCH 560
static float params[1028451], spatial[22 * MAX], globals[19], result[MAX + 4];
static float trunk[96 * STEP], first[96 * STEP], second[96 * STEP],
    side[32 * STEP];
static float padded[96 * PITCH], pool[96], bias[96], hidden[64];
static int n, area, stride;
static float *cursor;
API(weights) float *weights(void) { return params; }
API(inputs) float *inputs(void) { return spatial; }
API(features) float *features(void) { return globals; }
API(outputs) float *outputs(void) { return result; }
static float *take(int count) {
  float *p = cursor;
  cursor += count;
  return p;
}
static float relu(float x) { return x > 0 ? x : 0; }

static void dense(float *src, float *dst, int in, int out, int add) {
  float *w = take(in * out), *b = add ? take(out) : 0;
  for (int j = 0; j < out; j++) {
    float sum = b ? b[j] : 0;
    for (int i = 0; i < in; i++)
      sum += src[i] * w[i * out + j];
    dst[j] = sum;
  }
}
static void norm(float *src, float *dst, int channels, float *b) {
  float *scale = take(channels), *offset = take(channels);
  for (int c = 0; c < channels; c++) {
    float shift = offset[c] + (b ? b[c] * scale[c] : 0);
    for (int i = 0; i < area; i++)
      dst[c * stride + i] = relu(src[c * stride + i] * scale[c] + shift);
  }
}
static void summarize(float *src, int value) {
  float d = (n - 14) * 0.1f;
  for (int c = 0; c < 32; c++) {
    float sum = 0, max = 0;
    for (int i = 0; i < area; i++) {
      float x = src[c * stride + i];
      sum += x;
      if (x > max)
        max = x;
    }
    pool[c] = sum / area;
    pool[32 + c] = pool[c] * d;
    pool[64 + c] = value ? pool[c] * (d * d - 0.1f) : max;
  }
}
#define LOAD(ptr) (*(vec *)(ptr))
#define ACC(row, j) a##row##j += x##j * w[row]
#define ROW(row)                                                               \
  ACC(row, 0);                                                                 \
  ACC(row, 1);                                                                 \
  ACC(row, 2);                                                                 \
  ACC(row, 3)
static void conv(float *src, float *dst, int k, int in, int out) {
  int pitch = n + k - 1, len = pitch * pitch, start = (k / 2) * (pitch + 1);
  float *base = take(k * k * in * out);
  // Pack one padded image per input channel. A single immutable offset
  // table allows the hot loop to traverse 1x1, 3x3 and 5x5 kernels alike.
  int shifts[96 * 9];
  int count = 0;
  for (int i = 0; i < in; i++) {
    float *p = padded + i * PITCH;
    for (int j = 0; j < len + 16; j++)
      p[j] = 0;
    for (int y = 0; y < n; y++)
      for (int x = 0; x < n; x++)
        p[start + y * pitch + x] =
            src[i * (src == spatial ? area : stride) + y * n + x];
    for (int y = 0; y < k; y++)
      for (int x = 0; x < k; x++)
        shifts[count++] = i * PITCH + y * pitch + x;
  }
  for (int c = 0; c < out; c += 4) {
    // Skip the row padding after each tile by unpacking at the end.
    float tile[4 * PITCH];
    for (int t = 0; t < (n - 1) * pitch + n; t += 16) {
      vec a00 = {0}, a01 = {0}, a02 = {0}, a03 = {0}, a10 = {0}, a11 = {0},
          a12 = {0}, a13 = {0};
      vec a20 = {0}, a21 = {0}, a22 = {0}, a23 = {0}, a30 = {0}, a31 = {0},
          a32 = {0}, a33 = {0};
      for (int j = 0; j < count; j++) {
        float *x = padded + shifts[j] + t;
        vec x0 = LOAD(x), x1 = LOAD(x + 4), x2 = LOAD(x + 8), x3 = LOAD(x + 12);
        float *w = base + c * count + j * 4;
        ROW(0);
        ROW(1);
        ROW(2);
        ROW(3);
      }
#define WRITE(r)                                                               \
  LOAD(tile + r * PITCH + t) = a##r##0;                                        \
  LOAD(tile + r * PITCH + t + 4) = a##r##1;                                    \
  LOAD(tile + r * PITCH + t + 8) = a##r##2;                                    \
  LOAD(tile + r * PITCH + t + 12) = a##r##3
      WRITE(0);
      WRITE(1);
      WRITE(2);
      WRITE(3);
    }
    for (int r = 0; r < 4; r++)
      for (int y = 0; y < n; y++)
        for (int x = 0; x < n; x++)
          dst[(c + r) * stride + y * n + x] = tile[r * PITCH + y * pitch + x];
  }
}
API(evaluate) int evaluate(int size) {
  if (size != 9 && size != 13 && size != 19)
    return 0;
  n = size;
  area = n * n;
  stride = (area + 15) & ~15;
  cursor = params;
  conv(spatial, trunk, 5, 22, 96);
  dense(globals, bias, 19, 96, 0);
  for (int c = 0; c < 96; c++)
    for (int i = 0; i < area; i++)
      trunk[c * stride + i] += bias[c];
  for (int b = 0; b < 6; b++) {
    int mid = (b == 2 || b == 4) ? 64 : 96;
    norm(trunk, first, 96, 0);
    conv(first, second, 3, 96, mid);
    if (mid == 64) {
      conv(first, side, 3, 96, 32);
      norm(side, side, 32, 0);
      summarize(side, 0);
      dense(pool, bias, 96, 64, 0);
    }
    norm(second, second, mid, mid == 64 ? bias : 0);
    conv(second, first, 3, mid, 96);
    for (int i = 0; i < 96 * stride; i++)
      trunk[i] += first[i];
  }
  norm(trunk, trunk, 96, 0);
  conv(trunk, first, 1, 96, 32);
  conv(trunk, side, 1, 96, 32);
  norm(side, side, 32, 0);
  summarize(side, 0);
  dense(pool, bias, 96, 32, 0);
  norm(first, first, 32, bias);
  float *w = take(32);
  for (int i = 0; i < area; i++) {
    float sum = 0;
    for (int c = 0; c < 32; c++)
      sum += first[c * stride + i] * w[c];
    result[i] = sum;
  }
  dense(pool, result + area, 96, 1, 0);
  conv(trunk, side, 1, 96, 32);
  norm(side, side, 32, 0);
  summarize(side, 1);
  dense(pool, hidden, 96, 64, 1);
  for (int j = 0; j < 64; j++)
    hidden[j] = relu(hidden[j]);
  dense(hidden, result + area + 1, 64, 3, 1);
  return cursor - params;
}

// Read the normalized value-head feature planes while they are still hot.
// No extra convolution in search, and no change to the original value logits.
API(ownership) float *ownership(void) {
  static float points[MAX];
  for (int i = 0; i < area; ++i) {
    float v = 0;
    for (int c = 0; c < 32; ++c)
      v += side[c * stride + i] * point_weights[c];
    points[i] = v;
  }
  return points;
}
