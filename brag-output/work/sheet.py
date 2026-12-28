import sys,glob
from PIL import Image
fs=[f'stills/{int(n):04d}.png' for n in sys.argv[2].split(',')]
w=640;h=360;c=3
s=Image.new('RGB',(w*c,h*-(-len(fs)//c)))
for i,f in enumerate(fs): s.paste(Image.open(f).convert('RGB').resize((w,h),1),(i%c*w,i//c*h))
s.save(sys.argv[1])
