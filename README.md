# Bored Games (boredgamesreviewsite)

The Board Game Review App repository for **DM571 / DM889 – Software Engineering (2026)** at the University of Southern Denmark, Odense. Intended for educational / university project use only.

**Working Title:** *Bored Games*  
*The prototype is intended to run on `localhost`; scaling to an online service is not planned.*

---

## How to Run
1. Clone the repository to a desired folder.
2. Install [Node.js v24.20.0](https://nodejs.org/en/download/archive/v24.20.0) and [npm v12.0.2](https://www.npmjs.com/package/npm/v/12.0.2). Node.js v24.20.0 bundles npm v11.19.0, so after installing Node.js, run `npm install --global npm@12.0.2` to use the npm version this project was checked with; see the [npm install documentation](https://docs.npmjs.com/cli/v12/commands/npm-install).
3. In `backend/`, create a .env file with the following contents: (make sure to change your JWT_SECRET)
```bash
DATABASE_URL="file:./dev.db"
PORT=3001
BGG_API_TOKEN= # left blank as we cannot provide our own token
SEED_COUNT=2500
JWT_SECRET="replace-with-a-long-random-secret"
JWT_EXPIRES_IN=7d
```
4. Open a terminal in `./frontend` and another in `./backend`. It is recommended to keep both open for the duration of set up.

### Backend Setup
5. In the backend terminal, run `npm install` to install the needed dependencies.
6. In the backend terminal, run `npx prisma generate`. This will read the `schema.prisma` file present in `./backend/prisma`, generating the Prisma client to allow the site to query the databases.
7. In the backend terminal, run `npm run db:init`. This will copy the "seed" database from `seed.db` into `dev.db`; `dev.db` acts as the primary database for the website.
    - If you want to reset your `dev.db` database at any point, run `npm run db:reset` inside `./backend`.
        - This will fully overwrite the data in `dev.db` with the data in `seed.db`, so any accounts, reviews, or other data you have changed on the website will be effectively wiped.
    - Now that the database is initialized, you can choose to also initialize an administrator account in the database. This can be done by running `npm run create-admin`. An admin account with the email `admin@admin.com` will be generated, and a prompt for password selection will be available in the terminal.

### Frontend Setup
8. In the frontend terminal, run `npm install` to install the needed dependencies.

## How to Use
1. In the backend terminal, run `npm run dev` to start the Express server. Keep `PORT=3001` in `.env`; the frontend currently sends API requests to `http://localhost:3001`.
    - If you receive an error saying `"Cannot find module '.prisma/client/default"`, run `npx prisma generate` inside `./backend` again.
2. In the frontend terminal, run `npm run dev` to start the Vite development server, which should be pointed at port 5173. The website should open at [localhost:5173](http://localhost:5173).
3. You can either choose to create an account, log in to an existing account, or browse the site freely without an account. Creating an administrator account as outlined in step 7 of *How to Run* is suggested to understand how the moderator and administrator interfaces on the website work.

### Optional Frontend Checks
From the `frontend/` directory, run `npm run build` to create a production build or `npm run lint` to run ESLint.

---

## File Organization Chart

![Bored Games File Structure](assets/boredgames_filestructure.png)


---

## Data Source & Attribution

[![Powered by BGG](assets/powered-by-bgg.png)](https://boardgamegeek.com)

The local board-game catalog is populated with data and artwork sourced from the **[BoardGameGeek XML API2](https://boardgamegeek.com/wiki/page/BGG_XML_API2)** under a granted non-commercial educational license. Website searches run against the local catalog database.

* BoardGameGeek (BGG) is a registered trademark of BoardGameGeek, LLC.
* For more information on BoardGameGeek and their API terms, visit [boardgamegeek.com](https://boardgamegeek.com).

---

## Tech Stack

* **Frontend:** React, React Router, Vite, CSS, HTML
* **Backend:** Node.js, Express, Prisma ORM, bcrypt, SQLite (`better-sqlite3`)
* **External Integration:** BoardGameGeek XML API2 (via `fast-xml-parser`)
