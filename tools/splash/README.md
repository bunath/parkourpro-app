# Générique 3D

La vidéo et l’image de couverture livrées dans `public/splash` sont générées à partir de `scene.js`. Elles sont incluses dans l’application et ne nécessitent aucune dépendance 3D à l’exécution.

Pour refaire le rendu sous Windows, installer Chrome et FFmpeg, puis exécuter depuis la racine du projet dans PowerShell.

```powershell
$env:SPLASH_TOOLS = Join-Path $env:TEMP 'parkourpro-splash-tools'
npm install --prefix $env:SPLASH_TOOLS --no-save three@0.188.0 playwright-core@1.66.1
$frames = Join-Path $env:TEMP 'parkourpro-splash-frames'
node tools/splash/render.mjs $frames
ffmpeg -framerate 24 -i "$frames/frame_%03d.png" -vf 'scale=1280:720:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=0.8,fade=t=in:st=0:d=0.18' -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -movflags +faststart -an public/splash/intro.mp4
ffmpeg -i "$frames/frame_072.png" -vf 'scale=1280:720:flags=lanczos,setsar=1' -q:v 2 public/splash/poster.jpg
```

Le chemin Chrome par défaut est `C:\Program Files\Google\Chrome\Application\chrome.exe`. Définir `CHROME_PATH` si Chrome se trouve ailleurs. `scene.js` contient la géométrie, les éclairages et la trajectoire de caméra.
