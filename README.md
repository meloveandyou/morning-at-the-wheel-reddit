# Morning at the Wheel on Reddit

A calm pottery game that runs inside a Reddit post, built on [Devvit](https://developers.reddit.com/), Reddit's developer platform. Shape a pot on the wheel, glaze it and fire it. Fill customer orders for coins, or make whatever you like in the free studio.

The game is the same one as [morning-at-the-wheel](https://github.com/meloveandyou/morning-at-the-wheel). The only difference is where progress is saved: here each player's orders, coins, shop items and gallery are kept with their Reddit account, so they follow the player between posts and devices. People who are not logged in can still play, but nothing is kept.

## What's in a post

- **In the feed:** the cover, a short description, a **Play** button and a board of the top potters by orders filled.
- **After Play:** the full game, opened large.

## Files

- `src/client/wheel.js`: the game, unchanged, wrapped so it saves through the store it is given.
- `src/client/game.html`, `game.css`, `game.ts`: the full game page and the code that loads and saves progress.
- `src/client/splash.*`: the preview shown in the feed.
- `src/server/`: saving, the top potters board, and the menu item that adds a game post.
- `devvit.json`: the app's settings for Reddit.

## Putting it on Reddit

You need [Node.js](https://nodejs.org/) 22 or newer and a Reddit account.

1. `npm install`
2. `npm run login` signs this computer in to your Reddit developer account.
3. `npm run dev` uploads a test version and gives you a private test subreddit to play it in.
4. `npm run deploy` uploads a new version.
5. `npm run launch` sends the app to Reddit for review, so it can be added to public subreddits.

If Reddit says the name `morning-wheel` is taken, change `name` in `devvit.json` and `package.json` to another short name.

Once installed in a subreddit, the app adds a first post by itself. Moderators can add more from the subreddit menu with **New Morning at the Wheel post**.

## Commands

- `npm run build`: builds the game and the server.
- `npm run test:types` and `npm run lint`: check the code.
