"""Alley architecture, shutters, masonry, utilities, drainage and street props."""
from pathlib import Path
import math
import random
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from model import box, export, mat, rod, start, wire

start()
rng = random.Random(1512)
walls = [mat(f'Blue-gray plaster {i}', rgb) for i, rgb in enumerate([
    (.108,.135,.145), (.082,.109,.133), (.096,.12,.137), (.133,.148,.151)])]
brick = [mat(f'Soot-stained brick {i}', (.104+i*.014,.080+i*.008,.079+i*.006)) for i in range(5)]
concrete = mat('Curb concrete', (.091,.111,.123), .68)
joint = mat('Mortar and asphalt edge', (.033,.043,.052), .93)
steel = mat('Rain-dark steel', (.085,.107,.126), .34, .52)
black = mat('Cable and glass recess', (.022,.029,.039), .63)
window = mat('Distant window glass', (.12,.28,.31), .39, emission=.65)
violet = mat('Violet service light', (.42,.076,.31), .34, emission=1.7)
blue = mat('Cold service light', (.055,.41,.57), .32, emission=1.4)
bins = mat('Blue refuse bins', (.028,.087,.124), .54)
rust = mat('Rusty utilities', (.17,.085,.064), .66)


def shutter(side, z, width, h):
    x = side*2.969
    box((x,h*.49,z), (.12,h,width), black, .019)
    for j in range(int(h/.081)):
        y = .12+j*.081
        box((x-side*.068,y,z), (.040,.043,width-.065), steel, .005)
    for e in [-1,1]:
        box((x-side*.051,h*.50,z+e*width/2), (.075,h,.069), concrete, .006)
    box((x-side*.064,h+.06,z), (.185,.19,width+.16), steel, .016)
    box((x-side*.1,.36,z+.21), (.036,.031,.15), concrete, .006)


def facade_window(side, y, z, width, h, glowing):
    x = side*2.985
    box((x,y,z), (.145,h,width), black, .022)
    box((x-side*.073,y,z), (.031,h-.13,width-.14), window if glowing else steel)
    box((x-side*.092,y,z), (.033,h,.048), black)
    box((x-side*.09,y-h*.51,z), (.24,.085,width+.14), concrete, .01)
    for j in [-1,1]:
        box((x-side*.092,y+j*h*.23,z), (.028,.019,width), black)


def block(side, z, length, h, index):
    box((side*4.89,h/2,z), (3.74,h,length-.05), walls[index%len(walls)])
    box((side*4.86,h,z), (3.96,.16,length-.04), concrete,.01)
    x = side*2.997
    for y in [3.19, 5.38]:
        if y < h-.35:
            box((x,y,z), (.187,.108,length), concrete, .013)
    shutter(side,z + .15, min(length*.63,2.45), 2.57)
    for tier in range(2):
        for j in [-1,1]:
            y = 4.04+2.03*tier
            if y < h-.55:
                facade_window(side,y,z+j*length*.23,.86,1.06,rng.random()<.31)
    for row in range(10):
        for j in range(math.ceil(length/.38)):
            zz = z-length/2+.19+j*.38+(row%2)*.19
            if abs(zz-z)<min(length*.32,1.26) or abs(zz-z)>length*.49: continue
            box((side*3.005,.13+row*.126,zz), (.033,.112,.359), rng.choice(brick))
    pipe_z=z-length*.41
    wire([(side*2.88,.06,pipe_z),(side*2.88,2.97,pipe_z),
          (side*2.80,3.1,pipe_z+.14),(side*2.80,h-.45,pipe_z+.14)], .039, steel)
    for y in [.33,2,3.8]:
        rod((side*2.88,y,pipe_z),(side*3.03,y,pipe_z),.027,rust)
    for j in range(8):
        zz=z+rng.uniform(-length*.48,length*.48)
        y=rng.uniform(3.5,h-.2)
        box((side*3.016,y,zz), (.022,rng.uniform(.05,.25),rng.uniform(.1,.48)), rng.choice(walls))


def utilities():
    for side in [-1,1]:
        for i in range(7):
            z=-5.65+i*4.8
            block(side,z,4.83,rng.uniform(6.5,10.8),i+(side==1)*2)
        box((side*2.87,.078,7), (.31,.146,33.7), concrete)
        for i in range(43):
            z=-8.1+i*.73
            box((side*2.66,.054,z), (.15,.105,.708), concrete, .008)
        for z in [-3.9,1.8,6.1,10.4]:
            box((side*2.56,.031,z), (.29,.044,.49), black,.007)
            for i in range(7):
                box((side*2.56,.057,z-.201+i*.067), (.24,.013,.022), steel)
        for z in [-2.2,4.5,9.1]:
            box((side*2.71,.36,z), (.49,.65,.57), bins,.048)
            box((side*2.71,.703,z), (.54,.081,.62), steel,.022)
            box((side*2.73,.761,z), (.13,.042,.07), black,.009)
        for z in [2.35,9.07]:
            x=side*2.83
            box((x,2.24,z),(.31,.54,.51),steel,.021)
            for j in range(6):
                box((x-side*.164,2.07+j*.056,z),(.029,.018,.36),black)
    for z in [-3.25,.86,5.78,10.44,15.15]:
        for j in range(2):
            wire([(x,4.0+j*.16 + .117*x*x + .09*x,z+.083*x+j*.19)
                  for x in [-3.1+i*.31 for i in range(21)]], .011, black)
    box((0,4.5,-7.82),(6.19,9,1.2),walls[1])
    box((.8,3.91,-7.18),(1.77,2.04,.16),black,.018)
    for x in [.24,.81,1.38]:
        box((x,3.93,-7.08),(.4,1.76,.038),window if x==.81 else steel)
    box((-2.66,3.30,4.91),(.40,.13,.62),black,.025)
    box((-2.69,3.225,4.91),(.26,.034,.52),blue,.012)
    box((2.85,2.88,-2.05),(.24,.32,.76),black,.015)
    box((2.715,2.88,-2.05),(.038,.205,.59),violet,.01)


utilities()
export('alley', (-6.84, -.026, -9.85), (6.84, 10.637, 25.665))
