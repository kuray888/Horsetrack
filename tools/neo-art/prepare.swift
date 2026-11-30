import AppKit
import CoreImage
// Prépare les illustrations « néo » du cheval vivant pour l'app (cf. import.sh).
// usage: swift prepare.swift <dossier de sortie> <dossier des fonds> <images…>
// Pour chaque image : fond ramené à la teinte nuit (#172D4F), réduite à
// 640 px de large, bords fondus vers la couleur unie de son bord, puis la
// même couleur écrite en petit fond (fonds/<nom>.jpg) — l'app étire ce fond
// derrière le dessin : sur iOS, un aplat de couleur et une photo ne sortent
// pas de la même teinte, deux images issues du même calcul, si.
// Sans gestion des couleurs (NSNull) : les valeurs des pixels sont gardées
// telles quelles, sinon le décalage partait dans un espace linéaire.
let a = CommandLine.arguments
let out = a[1], fonds = a[2]
let tgt = (r: 0x17, g: 0x2D, b: 0x4F)
let ctx = CIContext(options: [.workingColorSpace: NSNull(), .outputColorSpace: NSNull()])
func save(_ ci: CIImage, _ path: String, _ q: Double) {
  let cg = ctx.createCGImage(ci, from: ci.extent)!
  try! NSBitmapImageRep(cgImage: cg).representation(using: .jpeg, properties: [.compressionFactor: q])!.write(to: URL(fileURLWithPath: path))
}
func meanBorder(_ ci: CIImage) -> CIVector {
  let e = ci.extent
  var acc = [0.0, 0.0, 0.0]; var n = 0.0
  for r in [CGRect(x: e.minX, y: e.minY, width: e.width, height: 6), CGRect(x: e.minX, y: e.maxY-6, width: e.width, height: 6),
            CGRect(x: e.minX, y: e.minY, width: 6, height: e.height), CGRect(x: e.maxX-6, y: e.minY, width: 6, height: e.height)] {
    let f = CIFilter(name: "CIAreaAverage")!
    f.setValue(ci, forKey: kCIInputImageKey); f.setValue(CIVector(cgRect: r), forKey: kCIInputExtentKey)
    var px = [UInt8](repeating: 0, count: 4)
    ctx.render(f.outputImage!, toBitmap: &px, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBA8, colorSpace: nil)
    acc[0] += Double(px[0]); acc[1] += Double(px[1]); acc[2] += Double(px[2]); n += 1
  }
  return CIVector(x: acc[0]/n/255, y: acc[1]/n/255, z: acc[2]/n/255, w: 1)
}
for f in a.dropFirst(3) {
  let rep = NSBitmapImageRep(data: NSImage(contentsOfFile: f)!.tiffRepresentation!)!
  var ci = CIImage(cgImage: rep.cgImage!, options: [.colorSpace: NSNull()])
  // 1. décalage vers la teinte nuit
  let b0 = meanBorder(ci)
  let m = CIFilter(name: "CIColorMatrix")!
  m.setValue(ci, forKey: kCIInputImageKey)
  m.setValue(CIVector(x: Double(tgt.r)/255 - b0.x, y: Double(tgt.g)/255 - b0.y, z: Double(tgt.b)/255 - b0.z, w: 0), forKey: "inputBiasVector")
  ci = m.outputImage!.cropped(to: ci.extent)
  // 2. réduction
  let s = CIFilter(name: "CILanczosScaleTransform")!
  s.setValue(ci, forKey: kCIInputImageKey); s.setValue(640.0 / ci.extent.width, forKey: kCIInputScaleKey); s.setValue(1.0, forKey: kCIInputAspectRatioKey)
  ci = s.outputImage!
  ci = ci.transformed(by: CGAffineTransform(translationX: -ci.extent.minX, y: -ci.extent.minY)).cropped(to: CGRect(x: 0, y: 0, width: floor(ci.extent.width), height: floor(ci.extent.height)))
  let e = ci.extent
  // 3. couleur unie du bord, et fondu des bords vers elle
  let c = meanBorder(ci)
  let solid = CIImage(color: CIColor(red: c.x, green: c.y, blue: c.z)).cropped(to: e)
  let g = CIFilter(name: "CIRadialGradient")!
  let half = e.width / 2
  g.setValue(CIVector(x: half, y: half), forKey: "inputCenter")
  g.setValue(half * 0.80, forKey: "inputRadius0"); g.setValue(half * 0.99, forKey: "inputRadius1")
  g.setValue(CIColor(red: 1, green: 1, blue: 1), forKey: "inputColor0"); g.setValue(CIColor(red: 0, green: 0, blue: 0), forKey: "inputColor1")
  // cercle → ellipse aux proportions de l'image
  let mask = g.outputImage!.transformed(by: CGAffineTransform(translationX: -half, y: -half).concatenating(CGAffineTransform(scaleX: 1, y: e.height / e.width)).concatenating(CGAffineTransform(translationX: half, y: e.height / 2))).cropped(to: e)
  let blend = CIFilter(name: "CIBlendWithMask")!
  blend.setValue(ci, forKey: kCIInputImageKey); blend.setValue(solid, forKey: kCIInputBackgroundImageKey); blend.setValue(mask, forKey: kCIInputMaskImageKey)
  let name = ((f as NSString).lastPathComponent as NSString).deletingPathExtension
  save(blend.outputImage!.cropped(to: e), "\(out)/\(name).jpg", 0.82)
  save(solid.cropped(to: CGRect(x: 0, y: 0, width: 8, height: 8)), "\(fonds)/\(name).jpg", 1.0)
  print("\(name) \(Int(e.width)) \(Int(e.height))")
}
