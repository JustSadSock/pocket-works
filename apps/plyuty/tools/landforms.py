"""Rebuild the two embedded height fields. Python 3, numpy, scipy and rasterio.

Run 'python tools/landforms.py' from the app. Reads only the intersecting
windows of the public COGs. Never downloads original source photography.
"""
from base64 import b64encode
from pathlib import Path

import numpy as np
import rasterio
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter, median_filter

# Existing local tangent plane. Reference point on OSM road centreline.
LON, LAT = 30.7266757, 50.168148
METRES_LON, METRES_LAT = 71445.35669382673, 111232.2654282154
SIN, COS = 0.07577276917114324, 0.997125111233358
X0, Z0, X1, Z1 = -1280, -1920, 1280, 1408
DTM = ('https://s3.opengeohub.org/global/edtm/'
       'gedtm_rf_{}_30m_s_20060101_20151231_go_epsg.4326.3855_v20250611.tif')
CHM = ('https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/'
       'dinov3_global_chm_v2_ml3/chm/1203032131.tif')


def coords(x, z, epsg):
    lon = LON + (COS * x - SIN * z) / METRES_LON
    lat = LAT + (-SIN * x - COS * z) / METRES_LAT
    if epsg == 4326:
        return lon, lat
    if epsg == 3857:
        radius = 6378137
        return radius * np.radians(lon), radius * np.arcsinh(np.tan(np.radians(lat)))
    raise ValueError(f'Unexpected CRS EPSG:{epsg}')


def read(url, x, z, scale):
    """Reproject each target sample to the containing pixel of the source."""
    data = np.empty((len(z), len(x)), dtype=np.float32)
    with rasterio.open('/vsicurl/' + url) as src:
        epsg = src.crs.to_epsg()
        if not np.isclose(src.scales[0], scale):
            raise ValueError('Unexpected units in ' + url)
        inverse = ~src.transform
        xx, zz = np.meshgrid(x[[0, -1]], z[[0, -1]])
        u, v = inverse * coords(xx, zz, epsg)
        col, row = int(u.min()), int(v.min())
        endcol, endrow = int(u.max()) + 1, int(v.max()) + 1
        if u.min() < 0 or v.min() < 0 or endcol > src.width or endrow > src.height:
            raise ValueError('No full coverage in ' + url)
        source = src.read(1, window=Window(col, row, endcol - col, endrow - row))
        for start in range(0, len(z), 128):
            rows = slice(start, start + 128)
            u, v = inverse * coords(x[None, :], z[rows, None], epsg)
            data[rows] = source[v.astype(int) - row, u.astype(int) - col]
        if src.nodata is not None and np.any(data == src.nodata):
            raise ValueError('Unexpected missing data in ' + url)
    return data * scale


def terrain(step):
    # Match the original street filter, with a full kernel halo at every border.
    # The 1 m lattice here only integrates source pixels across metric kernels.
    halo = 64
    x = np.arange(X0 - halo, X1 + halo + 1)
    z = np.arange(Z0 - halo, Z1 + halo + 1)
    heights = read(DTM.format('m'), x, z, .1)
    sigma = read(DTM.format('std'), x, z, .01)
    weights = np.clip(1.3 / sigma, .15, 1)
    clean = median_filter(heights, size=9)
    dtm = gaussian_filter(clean * weights, 14) / gaussian_filter(weights, 14)
    origin = dtm[halo - Z0, halo - X0]
    print('Filtered origin, m above EGM2008', round(float(origin), 3))
    relative = dtm[halo:-halo:step, halo:-halo:step] - origin
    return np.rint(relative * 100).astype('<i2')


def crowns(step):
    # Upper-middle order statistic. Isolated high predictions should not turn
    # a clearing into forest. A 4 m cell requires >= 6 of 16 occupied samples.
    offset = (1 - step) / 2
    x = np.arange(X0 + offset, X1 + step + offset)
    z = np.arange(Z0 + offset, Z1 + step + offset)
    heights = read(CHM, x, z, 1).astype('u1')
    patches = heights.reshape(len(z) // step, step, len(x) // step, step)
    rows = patches.transpose(0, 2, 1, 3).reshape(len(z) // step, len(x) // step, -1)
    k = int(step * step * .625)
    return np.partition(rows, k, axis=-1)[:, :, k]


def encode(name, values, step):
    depth, width = values.shape
    print(name, width, depth, 'range', values.min(), values.max())
    header = f'{X0}, {Z0}, {step}, {width}, {depth}, {values.itemsize}'
    payload = b64encode(values.tobytes()).decode('ascii')
    lines = '\n'.join(payload[i:i + 240] for i in range(0, len(payload), 240))
    return f'export const {name} = field({header}, `\n{lines}\n`)\n'


if __name__ == '__main__':
    path = Path(__file__).resolve().parents[1] / 'landforms.js'
    prefix, marker, _ = path.read_text(encoding='utf-8').partition('// Generated fields\n')
    if not marker:
        raise ValueError('Missing grid marker')
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',
                      CPL_VSIL_CURL_ALLOWED_EXTENSIONS='tif', GDAL_HTTP_TIMEOUT='60'):
        ground = encode('ground', terrain(8), 8)
        canopy = encode('canopy', crowns(4), 4)
    path.write_text(prefix + marker + ground + canopy, encoding='utf-8', newline='\n')
