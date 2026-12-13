# The Art of Forging

An offline, single-player craft simulation set in a Carpathian smithy. The central workpiece is a continuous deformable billet. Thermal state, plastic deformation and marks follow it between stations. The local model is a game approximation, unsuitable for engineering or practical instruction.

Three.js r160 is distributed under MIT, see three.LICENSE. The workshop, tools, score and simulation are original procedural sources.

## Play

Enter through the Pocket Works catalog. Start heats a chest strap. Move the strip over the fire to shift the hot zone. Tap along it on the anvil, hold longer for a stronger blow, slide sideways for oblique contact. Toggle face or either horn for different bends. Draw a file across cooled stock, polish or stamp, fit hardware, inspect the result and open the order to compare the drawing. A score of 40 and cooled metal allow sale. Air cooling fast-forwards the thermal solver. Software renderers use Phong lighting on the scenery and a smaller frame buffer. A successful sale advances the date and adds reputation. The last twelve objects are kept locally, including experiments from the free workshop.

The order book rotates four commissions among twenty patterns. The first job includes a piece of iron and fuel from the starting inventory. The shop sells new stock, fuel and six visible upgrades. If funds run out a day of outside work restores purchasing power. Tap the temperature to toggle detailed readings. Drag empty space to orbit, pinch or scroll to zoom. Settings independently control effects, music, camera, interface scale, rendering resolution and sound. Data and the launcher link are on the title screen.

## Tool motion

On the horn the tongs feed the selected section to the crown. The camera tracks the work while the free ends settle. On the bench drag across the metal with a mouse or a finger. The file cuts deeper toward the tongs. The leather pad follows small ellipses. A tap gives one short stroke. Lifting off the work breaks the path. The stamp seats vertically and holds briefly before withdrawing.

motion.js samples travel in material coordinates, independent of event and display frequency. The work model still averages surface finish across each section. Transverse motion is weighted for a typical strip width. The short settling motion is visual, and saves contain the settled state.

## Model and limits

metal.js carries 41 material cells in millimetres. Each has its own volume, mean thickness, width, transverse profile, intrinsic bend, thermal state, strain, damage and surface history. Heat exchange uses small time steps. Heated compression redistributes material through width and length. Oxide and filings subtract volume. orders.js measures the actual result and has no access to the renderer. No mesh is swapped when a commission is fulfilled.

Bending is planar, cross sections are parameterized, and heat is averaged across each section. Large offsets can overhang the anvil. Self-collision, fluid dynamics and fracture propagation are not solved. Heat and force scales are accelerated game approximations. Hardware is attached as a component. No procedural manufacturing instructions are intended.

## Build and test

Quick runtime. No remote dependencies. Serve the repository root over localhost or build the normal Pocket Works site. Run node --test apps/art-of-forging/qa/*.test.mjs from the root. The PWA uses the managed update script. See AUDIO.md for the recording study and score. The original procedural models, textures, contact motion and shaders are in workshop.js and smith.js, camera and water effects in view.js. Launcher icon source and build manifest are under asset-forge.
