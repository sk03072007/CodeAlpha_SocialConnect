# SocialConnect - Mini Social Media Platform

CodeAlpha Full Stack Development Internship - **Task 2**

## Features
- User registration & login (JWT + bcrypt)
- User profiles with bio, followers and following counts
- Create, view and delete posts
- Comments on posts
- Like / unlike posts
- Follow / unfollow users, with a "Following" feed
- Mobile-friendly responsive design

## Tech Stack
- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** MongoDB (Atlas) with Mongoose

## Run locally
```bash
npm install
cp .env.example .env     # on Windows: copy .env.example .env
# edit .env and add your MongoDB URI and a JWT secret
npm run dev
```
Open http://localhost:5000

## API Endpoints
| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/register | Create account |
| POST | /api/auth/login | Login |
| GET | /api/users | Suggested users |
| GET | /api/users/:username | Profile + posts |
| PUT | /api/users/me | Update bio |
| POST | /api/users/:id/follow | Follow / unfollow |
| GET | /api/posts?scope=following\|all | Feed |
| POST | /api/posts | Create post |
| DELETE | /api/posts/:id | Delete own post |
| POST | /api/posts/:id/like | Like / unlike |
| GET | /api/posts/:id/comments | List comments |
| POST | /api/posts/:id/comments | Add comment |

## Deployment
Deployed on Render (free web service) with MongoDB Atlas.
