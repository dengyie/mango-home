# Earth Texture Attribution

All planetary textures in `public/textures/` are optimized derivatives (`1024x512` equirectangular projections) of open-source / public-domain NASA imagery hosted by MIT-licensed WebGL Earth repositories on GitHub:

1. **`earth-land-mask.png`**
   - Source: [`vasturiano/three-globe`](https://github.com/vasturiano/three-globe/blob/master/example/img/earth-water.png) (MIT License)
   - Processing: Grayscale `1024x512` PNG normalized so continental landmass = `255` and oceans = `0`.

2. **`earth-topo.jpg`**
   - Source: [`vasturiano/three-globe`](https://github.com/vasturiano/three-globe/blob/master/example/img/earth-topology.png) (MIT License; derived from NASA Visible Earth topography)
   - Processing: Grayscale `1024x512` JPEG relief heightmap for sumi-e ink elevation shading.

3. **`earth-night.jpg`**
   - Source: [`vasturiano/three-globe`](https://github.com/vasturiano/three-globe/blob/master/example/img/earth-night.jpg) (MIT License; derived from NASA Earth Observatory Black Marble)
   - Processing: RGB `1024x512` JPEG city-light mask driving luminous warm-gold urban webs across ink continents.

4. **`earth-clouds.jpg`**
   - Source: [`bobbyroe/threejs-earth`](https://github.com/bobbyroe/threejs-earth/blob/main/textures/04_earthcloudmap.jpg) (MIT License; derived from NASA Visible Earth cloud map)
   - Processing: Grayscale `1024x512` JPEG atmospheric cloud cover layer for drifting ink-mist & cyclone wisps.
