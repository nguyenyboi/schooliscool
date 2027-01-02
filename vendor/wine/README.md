Runs 32-bit Windows programs in the browser for Test OS (js/osexe.js).

- `boxedwine.js`, `boxedwine.wasm`, `root.zip`: Boxedwine 18R2 by James Bryant, unchanged from "Boxedwine-Web-18R2.zip". Boxedwine is under the GNU GPL version 2. Source: https://github.com/danoon2/Boxedwine and https://sourceforge.net/projects/boxedwine/
- `root.zip` (called boxedwine.zip in the download) holds a small Linux system with Wine, which is under the GNU LGPL 2.1 or later. Source: https://gitlab.winehq.org/wine/wine
- `browserfs.min.js`: BrowserFS by John Vilk, MIT license. Source: https://github.com/jvilk/BrowserFS
- `frame.html`: the sealed, hidden page the program runs in. `helper.exe` lists the program's windows so Test OS can show them, and `open.exe` stands in for the apps of Test OS. Made for this site; their source is `helper.c` and `stub.c` in `vendor/wine64/source/`, built with mingw-w64.
