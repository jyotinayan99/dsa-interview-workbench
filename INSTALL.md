# Installation

Use desktop VS Code 1.100 or later. From Extensions, select Install from VSIX and choose dsa-interview-workbench-0.0.1.vsix. A dedicated profile is optional. No global settings changes are needed.

## Build from source

Use Node.js 22.17+ and npm. From the repository root run:

    npm ci
    npm test
    npm run package

The VSIX is generated in the repository root. Packaging does not publish to the Marketplace.
