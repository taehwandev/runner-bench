"""Orange vinyl tent, food counter, cooking utensils and alley-side seating."""
from pathlib import Path
import math
import random
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from model import anchor, ball, box, export, mat, mesh, ring, rod, start, wire

start()
rng = random.Random(821)
tarp = mat('Persimmon vinyl', (.65, .104, .009), .5, emission=.26)
tarp_edge = mat('Burnt orange binding', (.40, .048, .006), .6, emission=.12)
tarp_light = mat('Vinyl seams', (.81, .203, .022), .55, emission=.2)
pole = mat('Oxidized frame', (.14, .12, .11), .32, .65)
iron = mat('Blackened iron', (.055, .064, .07), .36, .65)
steel = mat('Brushed stainless', (.40, .43, .44), .29, .75)
aluminum = mat('Hot aluminum', (.61, .61, .55), .26, .50)
wood = mat('Counter edge', (.19, .075, .025), .55)
counter = mat('Weathered enamel', (.29, .077, .027), .47)
rubber = mat('Cable and feet', (.023, .019, .019), .82)
bulb = mat('Incandescent glass', (1, .59, .22), .24, emission=7)
red = mat('Red molded plastic', (.53, .015, .025), .29)
blue = mat('Blue molded plastic', (.015, .14, .27), .33)
broth = mat('Golden broth', (.40, .15, .037), .24)
food = mat('Fish cake', (.73, .37, .109), .54)
chili = mat('Rice cakes in chili sauce', (.58, .074, .018), .4)
ivory = mat('Paper and ceramic', (.79, .66, .43), .52)
bamboo = mat('Skewer wood', (.52, .29, .093), .69)
green = mat('Glass and scallion', (.033, .18, .087), .25)


def roof_height(x, z):
    return 3.11 - .51 * (abs(x) / 1.85) ** 1.22 - .035 * math.cos(6.3 * z + .7) - .025 * math.sin(17 * z + x)


def canopy():
    xs = [i * 3.7 / 30 - 1.85 for i in range(31)]
    zs = [i * 3.75 / 42 - 3.45 for i in range(43)]
    points = [(x, roof_height(x, z), z) for z in zs for x in xs]
    faces = [(i + 31, i + 32, i + 1, i) for j in range(42) for k in range(30) for i in [j * 31 + k]]
    mesh('Sagging gable', points, faces, tarp, smooth=True)
    for z in [-3.43, -2.6, -1.7, -.75, .28]:
        wire([(x, roof_height(x, z) + .008, z) for x in xs], .012, tarp_light)
    for side in [-1, 1]:
        points = []
        for z in zs:
            x = side * (1.81 + .032 * math.sin(23 * z) + .027 * math.cos(11 * z))
            h = roof_height(side * 1.85, z)
            points.extend([(side * 1.847, h, z), (x, h - .26 + .045 * math.sin(22 * z), z)])
        mesh('Side roof skirt', points, [(i, i+1, i+3, i+2) for i in range(0, 84, 2)], tarp_edge)
    hem = [roof_height(x, .3) - .25 - .025 * math.cos(16 * x) for x in xs]
    points = [p for x, h in zip(xs, hem) for p in [(x, roof_height(x, .3), .3), (x, h, .33)]]
    mesh('Entrance valance', points, [(i, i+1, i+3, i+2) for i in range(0, 60, 2)], tarp)
    wire([(x, h, .333) for x, h in zip(xs, hem)], .011, tarp_light)


def curtains_and_frame():
    for side in [-1, 1]:
        points = []
        for n in range(45):
            z = -3.42 + n * .078
            x = side * (1.75 + .033 * math.sin(n * .94) + .021 * math.cos(n * 1.7))
            points.extend([(side * 1.77, 2.53, z), (x, 1.25, z - .027), (x * 1.023, .30 + .09 * math.sin(n * .4), z)])
        mesh('Pleated side curtains', points, [(i+j, i+j+1, i+j+4, i+j+3) for i in range(0, 132, 3) for j in range(2)], tarp, True)
        for z in [-3.31, .18]:
            rod((side * 1.72, .045, z), (side * 1.72, 2.58, z), .033, pole)
            rod((side * 1.72, .03, z), (side * 1.72, .105, z), .054, rubber)
        rod((side * 1.72, 2.51, -3.35), (side * 1.72, 2.51, .29), .022, pole)
    back = [(i * .128 - 1.79, h, -3.37 + .040 * math.sin(i * 1.48)) for i in range(29) for h in [.15, 2.56]]
    mesh('Back curtain', back, [(i, i+1, i+3, i+2) for i in range(0, 56, 2)], tarp, True)
    gable = [p for i in range(29) for x in [i * .128 - 1.79]
             for p in [(x, 2.53, -3.4), (x, roof_height(x, -3.4), -3.4)]]
    mesh('Back gable', gable, [(i, i+1, i+3, i+2) for i in range(0, 56, 2)], tarp_edge, True)
    for z in [-3.31, .18]:
        wire([(-1.72, 2.54, z), (0, 3.01, z), (1.72, 2.54, z)], .022, pole)
    rod((0, 3.01, -3.34), (0, 3.01, .23), .024, pole)


def cart():
    box((0, .54, -.70), (3.11, .87, .75), counter, .025)
    box((0, .98, -.70), (3.25, .086, .91), steel, .029)
    box((0, .915, -.219), (3.20, .078, .028), wood, .009)
    box((0, .22, -.31), (3.12, .046, .034), pole, .005)
    for x in [-1.47, -.51, .51, 1.47]:
        box((x, .543, -.315), (.023, .68, .043), wood, .005)
        rod((x, .01, -.83), (x, .21, -.83), .038, iron)
    box((.86, .78, -2.50), (1.4, .064, .49), wood, .018)
    for x in [.25, 1.5]:
        for z in [-2.31, -2.7]:
            rod((x, .03, z), (x, .79, z), .025, pole)
    for i in range(6):
        x = .32 + i * .19
        rod((x, .815, -2.54), (x, .97, -2.54), .048, green)
        rod((x, .97, -2.54), (x, 1.034, -2.54), .022, green)
        rod((x, 1.03, -2.54), (x, 1.044, -2.54), .025, aluminum)


def pot(x, z, r, h):
    bottom = 1.035
    rim = bottom + h
    points = [(x + r * scale * math.cos(tau), y, z + r * scale * math.sin(tau))
              for y, scale in [(bottom, .81), (bottom+.047, 1), (rim, 1), (rim, .92), (bottom+.04, .72)]
              for i in range(40) for tau in [math.tau*i/40]]
    faces = [(i+j*40, (i+1)%40+j*40, (i+1)%40+(j+1)*40, i+(j+1)*40)
             for j in range(4) for i in range(40)]
    mesh('Pot wall', points, faces, aluminum, True)
    ring((x, rim, z), r*.96, .013, steel)
    rod((x, rim-.07, z), (x, rim-.047, z), r*.925, broth, 36)
    for side in [-1, 1]:
        a, b = x+side*r*.92, x+side*(r+.11)
        wire([(a, rim-.065, z-.077), (b, rim-.05, z-.077), (b, rim-.05, z+.077), (a, rim-.065, z+.077)], .017, iron)
    return rim


def fish_cake(x, z, y, angle, height):
    # A thin sheet threaded back and forth across the skewer.
    direction = (math.cos(angle), math.sin(angle))
    across = (-direction[1], direction[0])
    points = []
    for i in range(25):
        t = i / 24
        fold = .047 * math.sin(t * math.tau * 2.6)
        width = .036 + .009 * math.sin(9 * t + angle)
        for side in [-1, 1]:
            edge = side * width
            points.append((
                x + fold * direction[0] + edge * across[0],
                y + t * height + .007 * side * math.sin(18 * t + angle),
                z + fold * direction[1] + edge * across[1],
            ))
    mesh('Folded eomuk', points, [(i, i+1, i+3, i+2) for i in range(0,48,2)], food, True)


def food_service():
    stock = pot(-.92, -.72, .34, .31)
    skewers = pot(-.12, -.78, .25, .20)
    anchor('StockSteam', (-.92, stock, -.72))
    anchor('SkewerSteam', (-.12, skewers, -.78))
    for i in range(9):
        angle = i * 2.4
        radius = .047 + i * .015
        x = -.12 + math.cos(angle) * radius
        z = -.78 + math.sin(angle) * radius
        rise = rng.uniform(.29,.46)
        tip = (x + math.cos(angle)*.077, skewers + rise, z + math.sin(angle)*.077)
        rod((x, skewers-.10, z), tip, .006, bamboo, 7)
        fish_cake(x, z, skewers-.058, angle, rise*.56)
    for i in range(13):
        x, z = -.92+rng.uniform(-.20,.20), -.72+rng.uniform(-.16,.16)
        box((x,stock-.045,z),(.018,.004,.008),green if i%3 else food, yaw=rng.uniform(0,math.tau))
    box((.65, 1.057, -.65), (.69,.085,.46), iron, .028)
    box((.65, 1.104, -.65), (.63,.027,.39), chili, .015)
    for i in range(27):
        x, z = rng.uniform(.38,.91), rng.uniform(-.8,-.48)
        direction = rng.uniform(0, 6.28)
        rod((x,1.125,z), (x+math.cos(direction)*.054,1.14,z+math.sin(direction)*.054), .022, food if i%4 == 0 else chili, 10)
    for i in range(5):
        ring((1.29,1.045+i*.030,-.79), .112, .013, ivory)
    for i in range(3):
        x = 1.16 + i*.105
        rod((x,1.04,-.43), (x,1.149,-.43), .035, ivory, 14, .05)
    wire([(-1.1,1.28,-.8),(-1.18,1.45,-.94),(-1.33,1.59,-.96)], .015, steel)


def stool(x, z, color, angle):
    def point(a, y, b):
        return (x+a*math.cos(angle)-b*math.sin(angle), y, z+a*math.sin(angle)+b*math.cos(angle))
    box((x,.465,z), (.38,.065,.37), color, .047, -angle)
    box((x,.389,z), (.32,.095,.31), color, .026, -angle)
    for a in [-1, 1]:
        for b in [-1, 1]:
            rod(point(a*.20,.043,b*.195), point(a*.133,.409,b*.127), .037, color, 8, .047)
            box(point(a*.20,.026,b*.195), (.084,.044,.084), color, .009, -angle)
        wire([point(a*.178,.155,-.175), point(a*.178,.155,.175)], .023, color)


canopy()
curtains_and_frame()
cart()
food_service()
stool(-1.26, .66, blue, -.14)
stool(.87, .74, red, .23)
stool(1.43, 1.31, red, -.29)
box((.67,.519,.72), (.13,.035,.10), ivory, .009, -.35)
wire([(0,2.995,-.78),(.16,2.89,-.77),(.18,2.71,-.77),(.12,2.45,-.77)], .014, rubber)
rod((.12,2.30,-.77), (.12,2.46,-.77), .058, iron)
ball((.12,2.235,-.77), (.082,.112,.082), bulb)
rod((.12,2.403,-.77), (.12,2.448,-.77), .157, pole, 24, .076)
anchor('Bulb', (.12,2.19,-.77))
export('tent', (-1.859, .004, -3.45), (1.859, 3.182, 1.604))
