# PulseWork AI frontend

React 19 + Vite + Tailwind 4, built from the Stitch "PulseWork AI" terminal design
(near-black canvas, #00FF9C green, JetBrains Mono, sharp 4px corners).

## Run locally

```sh
npm install
npm run dev
```

The frontend calls `http://localhost:5000/api` by default. To use another backend, create `.env.local` with:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the backend first; setup is in [../PulseWork-Ai-Backend/README.md](../PulseWork-Ai-Backend/README.md).
Run `npm run db:seed` there to get demo employees, then register and sign in.

## Pages

| Route | Screen |
|---|---|
| `/` | Home (Landing) |
| `/login`, `/register` | Auth |
| `/dashboard` | Command-center overview |
| `/employees/:id?` | Employee wellbeing profile |
| `/terminal` | AI terminal |
| `/tasks` | Create task |
| `/admin/users` | Role management (admin only) |

Colours and fonts live in `src/index.css`; shared styles in `src/theme.js`.



cd /home/harijith/Downloads/OLD/PulseWork-AI/PulseWork-Ai-Backend
PATH=/home/harijith/.local/node-v20.19.0/node_modules/node-linux-x64/bin:$PATH PORT=5001 CORS_ORIGINS=http://127.0.0.1:5173,http://localhost:5173 npm run dev

cd /home/harijith/Downloads/OLD/PulseWork-AI/PulseWork-Ai-Frontenduploading a image not result in console cloudinary and showing server error
PATH=/home/harijith/.local/node-v20.19.0/node_modules/node-linux-x64/bin:$PATH VITE_API_URL=http://127.0.0.1:5001/api npm run dev
