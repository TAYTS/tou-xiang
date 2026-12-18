# 头香 Tou Xiang

A cosy, stylised 3D runner for phones, in the spirit of Temple Run, made for Chinese New Year 2027.

On the eve of the new year, people race to be the first to place their joss sticks at the temple (抢头香). In the game you run down a lantern-lit old chinatown street, inspired by Malacca's Jalan Tokong and 青云亭, dodging children, hawker stalls, firecrackers, 闪身步 dancers and lion dance troupes, and try to reach the temple first.

## How it plays

- Swipe (or press the left and right arrow keys) to change between 3 lanes. There's no jumping, sliding or turning corners.
- You carry 3 joss sticks, and each one acts as a shield. Each hit snaps one and shows a proverb (欲速则不达, 吃一堑，长一智, ...). Losing the last one means a slapstick fall and 再接再厉.
- The route is one fixed street of about 1.4 km, roughly 100 seconds of running, and it ends at the temple: you bow three times (三拜), place your sticks in the censer (香炉) and draw a fortune (求签). The more sticks you have left, the better the fortune (上上签 / 上签 / 中签). You can share it to group chats.

## Who it is for

Friends and family in group chats over Chinese New Year. You open a link and play straight away: no app, no account, no download wait.

## What matters

- It runs smoothly on an ordinary phone (60 fps) and the first screen loads quickly on 4G.
- It feels warm and festive: rounded chibi characters, flat colours, CNY reds and golds, lantern glow.
- It's fair: there is always a lane you can reach in time.
- The temple ending stays respectful.

## Dates

- Feature freeze: Sun 27 Dec 2026
- Soft launch to friends and family: Sun 3 Jan 2027
- Wider sharing through January, ahead of Chinese New Year on Sat 6 Feb 2027

## Not in version 1

Two-player races (planned for later, with Supabase), corners, jumping, saving a best time, and app-store versions.

## How it is built

three.js and TypeScript, built with Vite and hosted on Vercel. The game rules live in `src/sim/` with no three.js code, and the drawing only reads them. All models are headless Blender scripts in `tools/blender/` that export `.glb` files to `public/assets/`.
