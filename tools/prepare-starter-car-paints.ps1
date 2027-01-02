Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'

Add-Type -ReferencedAssemblies 'System.Drawing.dll' -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Collections.Generic;

public static class StarterCarPaints {
  static byte Byte(double value) { return (byte)Math.Max(0, Math.Min(255, (int)Math.Round(value))); }
  static double Clamp(double value) { return Math.Max(0, Math.Min(1, value)); }
  static bool IsBackground(Color color) {
    int lo = Math.Min(color.R, Math.Min(color.G, color.B));
    int hi = Math.Max(color.R, Math.Max(color.G, color.B));
    return lo >= 234 && hi - lo <= 28;
  }
  static Color Tint(Color pixel, Color paint) {
    int hi = Math.Max(pixel.R, Math.Max(pixel.G, pixel.B));
    int lo = Math.Min(pixel.R, Math.Min(pixel.G, pixel.B));
    double chroma = hi - lo;
    double luma = .299 * pixel.R + .587 * pixel.G + .114 * pixel.B;
    double mask = Clamp((luma - 132) / 46) * Clamp((66 - chroma) / 32);
    double shade = Math.Pow(luma / 238, 1.35);
    double highlight = Clamp((luma - 216) / 39) * .18;
    double[] original = { pixel.R, pixel.G, pixel.B };
    double[] target = { paint.R, paint.G, paint.B };
    byte[] result = new byte[3];
    for (int c = 0; c < 3; c++) {
      double tinted = target[c] * shade;
      tinted += (255 - tinted) * highlight;
      result[c] = Byte(original[c] * (1 - mask) + tinted * mask);
    }
    return Color.FromArgb(pixel.A, result[0], result[1], result[2]);
  }
  public static void Generate(string sourcePath, string outputDirectory, string id, string[,] paints) {
    using (Bitmap source = new Bitmap(sourcePath)) {
      int width = source.Width, height = source.Height, total = width * height;
      Color[] pixels = new Color[total];
      bool[] outside = new bool[total];
      int[] queue = new int[total];
      for (int y = 0; y < height; y++) for (int x = 0; x < width; x++) pixels[y * width + x] = source.GetPixel(x, y);
      int head = 0, tail = 0;
      Action<int> add = index => {
        if (outside[index] || !IsBackground(pixels[index])) return;
        outside[index] = true; queue[tail++] = index;
      };
      for (int x = 0; x < width; x++) { add(x); add((height - 1) * width + x); }
      for (int y = 0; y < height; y++) { add(y * width); add(y * width + width - 1); }
      while (head < tail) {
        int index = queue[head++], x = index % width;
        if (x > 0) add(index - 1);
        if (x + 1 < width) add(index + 1);
        if (index >= width) add(index - width);
        if (index + width < total) add(index + width);
      }
      int left = width, top = height, right = -1, bottom = -1;
      for (int i = 0; i < total; i++) if (!outside[i]) {
        int x = i % width, y = i / width;
        if (x < left) left = x; if (x > right) right = x;
        if (y < top) top = y; if (y > bottom) bottom = y;
      }
      if (right <= left || bottom <= top) throw new InvalidOperationException("Could not isolate car: " + id);
      int cropWidth = right - left + 1, cropHeight = bottom - top + 1;
      for (int p = 0; p < paints.GetLength(0); p++) {
        Color paint = ColorTranslator.FromHtml(paints[p, 1]);
        using (Bitmap output = new Bitmap(cropWidth, cropHeight, PixelFormat.Format32bppArgb))
        using (Bitmap raceOutput = new Bitmap(cropWidth, cropHeight, PixelFormat.Format32bppArgb)) {
          for (int y = top; y <= bottom; y++) for (int x = left; x <= right; x++) {
            int index = y * width + x;
            Color pixel = outside[index] ? Color.Transparent : Tint(pixels[index], paint);
            output.SetPixel(x - left, y - top, pixel);
            // Keep garage art faithful to the supplied source; race renderer expects nose-right sprites.
            raceOutput.SetPixel(cropWidth - 1 - (x - left), cropHeight - 1 - (y - top), pixel);
          }
          string paintFile = id + "-" + paints[p, 0] + ".png";
          output.Save(System.IO.Path.Combine(outputDirectory, paintFile), ImageFormat.Png);
          raceOutput.Save(System.IO.Path.Combine(outputDirectory, id + "-" + paints[p, 0] + "-race.png"), ImageFormat.Png);
          if (p == 0) {
            output.Save(System.IO.Path.Combine(outputDirectory, id + "-base.png"), ImageFormat.Png);
            raceOutput.Save(System.IO.Path.Combine(outputDirectory, id + ".png"), ImageFormat.Png);
          }
        }
      }
      Console.WriteLine(id + ": " + cropWidth + "x" + cropHeight + ", " + paints.GetLength(0) + " colors, garage and race orientations");
    }
  }
}
'@

$root = Split-Path -Parent $PSScriptRoot
$cars = @{
  'ae91' = @(
    @('white', '#F0EFEA'), @('silver', '#B8BDC2'), @('black', '#1A1B1E'),
    @('red', '#C41E24'), @('dark-blue', '#1E3654'), @('graphite', '#5F646B')
  )
  'kp61' = @(
    @('white', '#F0EFEA'), @('red', '#C8281E'), @('yellow', '#E3B51F'),
    @('light-blue-metallic', '#6F9BC4'), @('silver', '#B8BDC2'), @('black', '#1A1B1E')
  )
  'alto-works-cc72v' = @(
    @('white', '#F2F2EE'), @('red', '#CC1F2D'), @('black', '#17181B'),
    @('silver', '#BCC1C6'), @('blue', '#1F4E9A'), @('burgundy', '#6E1F2B')
  )
}
foreach ($id in $cars.Keys) {
  $paintData = New-Object 'string[,]' $cars[$id].Count, 2
  for ($i = 0; $i -lt $cars[$id].Count; $i++) {
    $paintData[$i, 0] = $cars[$id][$i][0]
    $paintData[$i, 1] = $cars[$id][$i][1]
  }
  $source = Join-Path $root "assets/source/starter-cars/$id.jpg"
  [StarterCarPaints]::Generate($source, (Join-Path $root 'assets/cars'), $id, $paintData)
}
