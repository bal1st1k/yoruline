param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$ids = @('altezza', 'ae85', 'mrs', 'mr2', 'ae86', 'supra')
$modes = @{ altezza = 'tan'; ae85 = 'light'; mrs = 'light'; mr2 = 'red'; ae86 = 'light'; supra = 'red' }
$catalogPath = Join-Path $root 'js\catalog.js'
$dataJson = & node -e "const c=require(process.argv[1]);const ids=process.argv.slice(2);const json=JSON.stringify(Object.fromEntries(ids.map(id=>{const car=c.cars.find(x=>x.id===id);return [id,{source:car.sprite,angle:car.spriteAngle,colors:c.getCarPaints(id)}]})));process.stdout.write(json.replace(/[^\x00-\x7f]/g,ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0')))" $catalogPath @ids
if ($LASTEXITCODE -ne 0) { throw 'Could not read the Toyota paint catalogue.' }
$models = $dataJson | ConvertFrom-Json

Add-Type -AssemblyName System.Drawing
$drawingDir = Split-Path -Parent ([System.Drawing.Bitmap].Assembly.Location)
$drawingRefs = @([System.Drawing.Bitmap].Assembly.Location)
foreach ($extra in 'System.Private.Windows.GdiPlus.dll', 'System.Private.Windows.Core.dll') {
    $candidate = Join-Path $drawingDir $extra
    if (Test-Path $candidate) { $drawingRefs += $candidate }
}
Add-Type -ReferencedAssemblies $drawingRefs -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class ToyotaBodyPaint {
    static double Clamp(double x) { return Math.Max(0, Math.Min(1, x)); }
    static double Smooth(double x) { x = Clamp(x); return x * x * (3 - 2 * x); }
    static double Hue(double r, double g, double b, double hi, double chroma) {
        if (chroma < 1) return 0;
        double h = hi == r ? (g - b) / chroma : hi == g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma;
        return (h * 60 + 360) % 360;
    }
    static double Mask(byte r, byte g, byte b, string mode) {
        double hi = Math.Max(r, Math.Max(g, b)), lo = Math.Min(r, Math.Min(g, b)), chroma = hi - lo;
        if (mode == "light") return Smooth((hi - 100) / 85) * Smooth((65 - chroma) / 45);
        double hue = Hue(r, g, b, hi, chroma);
        if (mode == "tan") return Smooth((hi - 65) / 70) * Smooth((chroma - 12) / 35) * Smooth((75 - Math.Abs(hue - 36)) / 45);
        double redDistance = Math.Min(hue, 360 - hue);
        return Smooth((hi - 45) / 65) * Smooth((chroma - 18) / 42) * Smooth((50 - redDistance) / 35);
    }
    public static Bitmap Prepare(string source, double angle, bool removeGreyShadow) {
        using (var original = new Bitmap(source)) {
            double scale = Math.Min(1, 1536.0 / Math.Max(original.Width, original.Height));
            int width = (int)Math.Round(original.Width * scale), height = (int)Math.Round(original.Height * scale);
            using (var image = new Bitmap(width, height, PixelFormat.Format32bppArgb)) {
                using (var graphics = Graphics.FromImage(image)) {
                    graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    graphics.DrawImage(original, 0, 0, width, height);
                }
                var rect = new Rectangle(0, 0, width, height);
                var bits = image.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
                int left = width, top = height, right = -1, bottom = -1, removed = 0;
                try {
                    var pixels = new byte[bits.Stride * height];
                    Marshal.Copy(bits.Scan0, pixels, 0, pixels.Length);
                    int whites = 0, blacks = 0;
                    Action<int> inspect = p => {
                        int i = (p / width) * bits.Stride + (p % width) * 4;
                        int lo = Math.Min(pixels[i], Math.Min(pixels[i + 1], pixels[i + 2]));
                        int hi = Math.Max(pixels[i], Math.Max(pixels[i + 1], pixels[i + 2]));
                        if (lo > 235) whites++; else if (hi < 23) blacks++;
                    };
                    for (int x = 0; x < width; x += Math.Max(1, width / 35)) { inspect(x); inspect((height - 1) * width + x); }
                    for (int y = 0; y < height; y += Math.Max(1, height / 35)) { inspect(y * width); inspect(y * width + width - 1); }
                    bool light = whites >= blacks;
                    var seen = new bool[width * height];
                    var queue = new int[width * height];
                    int head = 0, tail = 0;
                    Action<int> enqueue = p => {
                        if (seen[p]) return;
                        seen[p] = true;
                        int i = (p / width) * bits.Stride + (p % width) * 4;
                        int lo = Math.Min(pixels[i], Math.Min(pixels[i + 1], pixels[i + 2]));
                        int hi = Math.Max(pixels[i], Math.Max(pixels[i + 1], pixels[i + 2]));
                        if (pixels[i + 3] == 0 || (light ? lo >= 235 && hi - lo <= 25 || removeGreyShadow && hi >= 65 && hi - lo <= 35 : hi <= 23)) queue[tail++] = p;
                    };
                    for (int x = 0; x < width; x++) { enqueue(x); enqueue((height - 1) * width + x); }
                    for (int y = 0; y < height; y++) { enqueue(y * width); enqueue(y * width + width - 1); }
                    while (head < tail) {
                        int p = queue[head++], x = p % width, i = (p / width) * bits.Stride + x * 4;
                        pixels[i + 3] = 0;
                        if (x > 0) enqueue(p - 1);
                        if (x + 1 < width) enqueue(p + 1);
                        if (p >= width) enqueue(p - width);
                        if (p + width < width * height) enqueue(p + width);
                    }
                    removed = tail;
                    for (int y = 0; y < height; y++) for (int x = 0; x < width; x++) {
                        int i = y * bits.Stride + x * 4;
                        if (pixels[i + 3] == 0) continue;
                        left = Math.Min(left, x); right = Math.Max(right, x);
                        top = Math.Min(top, y); bottom = Math.Max(bottom, y);
                    }
                    Marshal.Copy(pixels, 0, bits.Scan0, pixels.Length);
                } finally { image.UnlockBits(bits); }
                if (right < left || bottom < top || removed < 100) throw new Exception("Invalid source sprite: " + source);
                int cropWidth = right - left + 1, cropHeight = bottom - top + 1;
                bool vertical = Math.Abs(Math.Sin(angle)) > .5;
                int other = (int)Math.Round(1024.0 * (vertical ? (double)cropWidth / cropHeight : (double)cropHeight / cropWidth));
                var output = new Bitmap(1040, other + 16, PixelFormat.Format32bppArgb);
                using (var graphics = Graphics.FromImage(output)) {
                    graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    graphics.TranslateTransform(output.Width / 2f, output.Height / 2f);
                    graphics.RotateTransform((float)(-angle * 180 / Math.PI));
                    float drawWidth = vertical ? other : 1024, drawHeight = vertical ? 1024 : other;
                    graphics.DrawImage(image, new RectangleF(-drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight),
                        new RectangleF(left, top, cropWidth, cropHeight), GraphicsUnit.Pixel);
                }
                return output;
            }
        }
    }
    public static void Render(Bitmap original, string target, string mode, string hex) {
        using (var bitmap = new Bitmap(original.Width, original.Height, PixelFormat.Format32bppArgb)) {
            using (var graphics = Graphics.FromImage(bitmap)) graphics.DrawImageUnscaled(original, 0, 0);
            var rect = new Rectangle(0, 0, bitmap.Width, bitmap.Height);
            var bits = bitmap.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            try {
                var pixels = new byte[bits.Stride * bitmap.Height];
                Marshal.Copy(bits.Scan0, pixels, 0, pixels.Length);
                var masks = new double[bitmap.Width * bitmap.Height];
                double totalBrightness = 0, totalMask = 0;
                for (int y = 0; y < bitmap.Height; y++) for (int x = 0; x < bitmap.Width; x++) {
                    int i = y * bits.Stride + x * 4, p = y * bitmap.Width + x;
                    if (pixels[i + 3] < 16) continue;
                    byte b = pixels[i], g = pixels[i + 1], r = pixels[i + 2];
                    double mask = Mask(r, g, b, mode);
                    masks[p] = mask;
                    if (mask > .65) { totalBrightness += Math.Max(r, Math.Max(g, b)) * mask; totalMask += mask; }
                }
                if (totalMask < 200) throw new Exception("Body mask is empty: " + target);
                double midtone = totalBrightness / totalMask;
                var color = ColorTranslator.FromHtml(hex);
                for (int y = 0; y < bitmap.Height; y++) for (int x = 0; x < bitmap.Width; x++) {
                    int i = y * bits.Stride + x * 4, p = y * bitmap.Width + x;
                    double mask = masks[p];
                    if (mask == 0) continue;
                    double brightness = Math.Max(pixels[i + 2], Math.Max(pixels[i + 1], pixels[i]));
                    double shade = Math.Pow(brightness / midtone, 1.15);
                    double highlight = Clamp((brightness - midtone) / Math.Max(40, 255 - midtone)) * .16;
                    int[] channels = { color.B, color.G, color.R };
                    for (int c = 0; c < 3; c++) {
                        double tinted = Math.Min(255, channels[c] * shade);
                        tinted += (255 - tinted) * highlight;
                        pixels[i + c] = (byte)Math.Round(pixels[i + c] * (1 - mask) + tinted * mask);
                    }
                }
                Marshal.Copy(pixels, 0, bits.Scan0, pixels.Length);
            } finally { bitmap.UnlockBits(bits); }
            Directory.CreateDirectory(Path.GetDirectoryName(target));
            bitmap.Save(target, ImageFormat.Png);
        }
    }
}
'@

foreach ($id in $ids) {
    $model = $models.$id
    $source = Join-Path $root $model.source
    $prepared = [ToyotaBodyPaint]::Prepare($source, [double]$model.angle, $id -eq 'supra')
    try {
        $baseTarget = Join-Path $root "assets/cars/$id-base.png"
        $prepared.Save($baseTarget, [System.Drawing.Imaging.ImageFormat]::Png)
        Write-Output "$id base"
        foreach ($paint in $model.colors.PSObject.Properties) {
            $code = $paint.Name
            $hex = $paint.Value[1]
            $target = Join-Path $root "assets/cars/$id-$code.png"
            [ToyotaBodyPaint]::Render($prepared, $target, $modes[$id], $hex)
            Write-Output "$id $code $hex"
        }
    } finally {
        $prepared.Dispose()
    }
}
