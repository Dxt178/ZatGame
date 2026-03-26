set romsize 4k
set tv ntsc

dim speed = a
dim gameover = b
dim hazardx = c
dim hazardy = d
dim hazard2x = e
dim hazard2y = f
dim frame = g

scorecolor = $1E
COLUBK = $00

player0:
%00111100
%01111110
%11111111
%11111111
%11111111
%01111110
%00111100
%00011000
end

player0x = 72
player0y = 80

hazardx = 20
hazardy = 10
hazard2x = 120
hazard2y = 40
speed = 1
gameover = 0
score = 0

playfield:
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
end

main
 if gameover then goto overloop

 if joy0left then player0x = player0x - 1
 if joy0right then player0x = player0x + 1
 if joy0up then player0y = player0y - 1
 if joy0down then player0y = player0y + 1

 if player0x < 8 then player0x = 8
 if player0x > 152 then player0x = 152
 if player0y < 10 then player0y = 10
 if player0y > 86 then player0y = 86

 missile0x = hazardx
 missile0y = hazardy
 missile1x = hazard2x
 missile1y = hazard2y

 hazardy = hazardy + speed
 hazard2y = hazard2y + speed

 if hazardy > 95 then hazardy = 4 : hazardx = (rand & 127) + 16
 if hazard2y > 95 then hazard2y = 4 : hazard2x = (rand & 127) + 16

 if collision(player0,missile0) then gameover = 1
 if collision(player0,missile1) then gameover = 1

 frame = frame + 1
 if frame = 15 then score = score + 1 : frame = 0

 if score > 40 then speed = 2
 if score > 120 then speed = 3
 if score > 220 then speed = 4

 drawscreen
 goto main

overloop
 if switchreset then goto reboot
 drawscreen
 goto overloop

reboot
 score = 0
 speed = 1
 frame = 0
 gameover = 0
 player0x = 72
 player0y = 80
 hazardx = 20
 hazardy = 10
 hazard2x = 120
 hazard2y = 40
 goto main

