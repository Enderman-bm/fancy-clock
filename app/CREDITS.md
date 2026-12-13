# Credits

## Black hole fallback image

- **Work:** Black Hole Accretion Disk Visualization, frame `Black_Hole_Accretion_Disk_Sim_4k_ProRes.00386_print.jpg`
- **Creator:** NASA’s Goddard Space Flight Center / Jeremy Schnittman
- **Source:** https://svs.gsfc.nasa.gov/13326/
- **Local file:** `assets/blackhole-nasa.jpg`
- **Use:** loading poster and WebGL-unavailable fallback for the “宇宙黑洞” clock theme

The real-time renderer is implemented in `js/bg/blackhole-scene.js`. It uses the physics and visual characteristics documented by NASA as references; no third-party shader code or NASA video frames are used for the animated scene.
