import AppKit
let directory = CommandLine.arguments[1]
try FileManager.default.createDirectory(atPath:directory,withIntermediateDirectories:true)
for size in [16,32,128,256,512] {
 for factor in [1,2] {
  let pixels = size * factor
  let bitmap = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:pixels,pixelsHigh:pixels,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
  NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:bitmap)
  NSGraphicsContext.current!.cgContext.scaleBy(x:CGFloat(pixels)/1024,y:CGFloat(pixels)/1024)
  let gold = NSColor(red:0.85,green:0.71,blue:0.43,alpha:1)
  NSColor(red:0.075,green:0.16,blue:0.21,alpha:1).setFill()
  NSBezierPath(roundedRect:NSRect(x:24,y:24,width:976,height:976),xRadius:210,yRadius:210).fill()
  gold.withAlphaComponent(0.55).setStroke()
  for radius:CGFloat in [342,280] { let circle = NSBezierPath(ovalIn:NSRect(x:512-radius,y:512-radius,width:radius*2,height:radius*2)); circle.lineWidth = 5; circle.stroke() }
  let lines = NSBezierPath(); lines.lineWidth = 4
  for angle in stride(from:0.0,to:Double.pi*2,by:Double.pi/4) { lines.move(to:NSPoint(x:512+cos(angle)*295,y:512+sin(angle)*295)); lines.line(to:NSPoint(x:512+cos(angle)*398,y:512+sin(angle)*398)) }; lines.stroke()
  let crown = NSBezierPath(); crown.move(to:NSPoint(x:365,y:610)); for point in [NSPoint(x:327,y:748),NSPoint(x:436,y:695),NSPoint(x:512,y:793),NSPoint(x:588,y:695),NSPoint(x:697,y:748),NSPoint(x:659,y:610)] { crown.line(to:point) }; crown.close(); gold.setFill(); crown.fill()
  let word:NSString = "S"; let font = NSFont(name:"Georgia",size:390)!
  let attributes:[NSAttributedString.Key:Any] = [.font:font,.foregroundColor:gold]
  let measured = word.size(withAttributes:attributes); word.draw(at:NSPoint(x:(1024-measured.width)/2,y:205),withAttributes:attributes)
  NSGraphicsContext.restoreGraphicsState()
  let suffix = factor == 2 ? "@2x" : ""
  try bitmap.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"\(directory)/icon_\(size)x\(size)\(suffix).png"))
 }
}
