# Rod Packing Cross-Section Explorer

An interactive web-based tool for visualizing and analyzing the cross-sectional geometry of 3D rod packings.

## Features
- **Dynamic Exploration**: Scrub through the Z-depth of a packing using a slider.
- **Support for Multi-Config**: Select different Rod Counts (N) and Aspect Ratios (AR).
- **Geometric Analysis**: Real-time histograms for Major Axis, Eccentricity, Aspect Ratio, and Angle distribution.
- **Physical Fidelity**: Accurately models intersections of capped cylinders, handling horizontal rod edge cases.

## Usage

### Local Hosting
Due to browser CORS restrictions, you must serve the files through a local server to load the JSON data. A Python helper script is provided:

```bash
python3 launch_explorer.py
```

Or use any standard static server:
```bash
python3 -m http.server 8000
```

### GitHub Pages Deployment
This app is designed to be hosted as a static site. Simply upload the contents of this folder to a GitHub repository and enable GitHub Pages in the settings.

## Data Source
The processed data is located in the `data/` folder as JSON files. These were generated from raw rod configuration files using the `analyze_cross_sections.py` engine.
