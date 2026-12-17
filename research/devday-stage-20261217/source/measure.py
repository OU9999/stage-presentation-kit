"""Measure visible states in the title reference. All pixels are native 1920 x 1080."""
import csv
from pathlib import Path
import subprocess
import numpy as np

here = Path(__file__).parent
rows = [(0,295), (295,565), (565,820), (820,1080)]
runs = []
def bounds(mask, offset):
    y,x = np.nonzero(mask)
    if len(x) == 0:
        return (None,)*4
    return (x.min(), y.min()+offset, x.max(), y.max()+offset)

with subprocess.Popen(['ffmpeg','-v','error','-i',str(here/'claw.mp4'),'-pix_fmt','rgb24','-f','rawvideo','pipe:1'],stdout=subprocess.PIPE) as decoder:
    for index in range(204):
        pixels=np.frombuffer(decoder.stdout.read(1920*1080*3),dtype='uint8').reshape(1080,1920,3)
        r,g,b=pixels.transpose(2,0,1)
        orange=(r>165)&(g>52)&(g<165)&(b<72)
        ink=(b>146)&(r>80)
        for i,(start,end) in enumerate(rows):
            points=orange[start:end]
            letters=ink[start:end]
            runs.append((index,round(7+(48+index)*1001/60000,4),i+1,points.sum(),*bounds(points,start),letters.sum(),*bounds(letters,start)))
assert decoder.returncode == 0
with (here/'claw.csv').open('w',newline='') as f:
    w=csv.writer(f, lineterminator='\n')
    w.writerow('index t_s row orange_px ox0 oy0 ox1 oy1 ink_px ix0 iy0 ix1 iy1'.split())
    w.writerows(runs)
for i in range(1,5):
    seq=[r for r in runs if r[2]==i and r[0]>=2]
    end=seq[-1]
    print(i,'orange≥50',next(r[1] for r in seq if r[3]>=50),max(r[1] for r in seq if r[3]>=50),
          'ink≥100',next(r[1] for r in seq if r[8]>=100),
          'ink99%',next(r[1] for r in seq if r[8]>=end[8]*.99),
          'ink final bounds',*(int(c) for c in end[-4:]))

def output(name, offset, n, labels, row):
    command = ['ffmpeg','-v','error','-i',str(here/(name+'.mp4')),'-f','rawvideo','-pix_fmt','rgb24','pipe:1']
    with subprocess.Popen(command, stdout=subprocess.PIPE) as decoder, (here/(name+'.csv')).open('w',newline='') as f:
        writer = csv.writer(f,lineterminator='\n')
        writer.writerow(['index','t_s']+labels.split())
        for i in range(n):
            image=np.frombuffer(decoder.stdout.read(1920*1080*3),dtype='uint8').reshape(1080,1920,3)
            writer.writerow([i,round(offset+i*1001/60000,4),*row(image)])
        assert not decoder.stdout.read()
    assert decoder.returncode == 0

def arc(image):
    # Restrict to the marker path. In its resting position the number starts farther right.
    r,g,b=image[:390,:250].transpose(2,0,1)
    mark=(r>175)&(g<70)&(b<70)
    mark[:170,179:]=False
    y,x=np.nonzero(mark)
    # Count bright pixels in a fixed region of the old/new terminal window.
    return [round(np.median(x),1),round(np.median(y),1),np.sum(image[60:1000,400:,1]>130)]

def expression(image):
    y,x=np.nonzero(image[315:660,252:472,1]>140)
    center=315+(y.max()+y.min())/2
    # Monitor the same round foreground face relative to the fixed branch and its end labels.
    # Upper and lower limits exclude the left edge of the smile and the label underneath.
    blue=np.sum(image[165:331,1213:1372,2]>140)
    label=np.sum(image[190:309,1380:1690,1]>128)
    return [round(center,1),blue,label,np.sum(image[55:247,:826,1]>128)]

output('arc',546,95,'red_x red_y terminal_ink_px',arc)
output('expression',1004,255,'face_y blue_px art_px title_px',expression)

# Rectangles in 640 x 360 coordinates are generous windows around one full
# line of text. Measure its actual ink at 1920 x 1080 on the archived JPEGs.
from PIL import Image
samples=[
 ('8_816','title',10,20,200,64),('8_816','primary',263,112,364,136),
 ('8_816','peer',106,116,177,139),('8_816','detail',91,139,208,166),
 ('8_1020','title',12,20,222,54),('8_1020','owner',80,214,180,247),
 ('8_1020','target',457,194,551,227),('8_936','label',135,44,282,78),
 ('8_936','quote',135,84,491,111),('8_936','quote2',135,111,491,131),
 ('8_1380','chart-title',15,71,210,98),('8_1380','legend',42,169,152,188),
 ('8_1380','axis',330,271,585,299),('9_455','list-title',21,23,330,76),
 ('9_455','list-item',183,102,487,147),
 ('10_582','step-title',114,14,280,61),('10_582','step-detail',141,98,249,125),
 ('10_582','terminal',334,191,602,205)
]
with (here/'geometry.csv').open('w',newline='') as f:
    writer=csv.writer(f,lineterminator='\n')
    writer.writerow('source role left top right bottom width height'.split())
    for name,role,x0,y0,x1,y1 in samples:
        image=np.asarray(Image.open(here/'frames'/(name+'.jpg')).convert('RGB'))
        assert image.shape==(1080,1920,3)
        crop=image[y0*3:y1*3,x0*3:x1*3]
        x,y,X,Y=bounds(crop.min(2)>115,y0*3)
        writer.writerow([name,role,x+x0*3,y,X+x0*3,Y,X-x+1,Y-y+1])
