# Chat App: Backend

Real-time chat API built with Node.js, Express, MongoDB and Socket.IO (WebSockets).

## Features

- Register, login and logout with JWT authentication
- Access token in an httpOnly cookie, refresh token stored server-side
- Profile with display name and picture (default avatar for new users)
- Profile picture upload with Multer, stored on ImageKit
- Real-time one-to-one messaging with Socket.IO
- Edit a sent message within 15 minutes
- Delete a sent message within 1 day (soft delete)
- Chat history loaded from MongoDB

## Tech Stack

Node.js, Express 5, MongoDB with Mongoose, Socket.IO, JWT, bcrypt, Multer, ImageKit, express-validator, helmet, express-rate-limit

## Getting Started

1. Clone the repo and go to the backend folder
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env` and fill in the values
4. Start in development: `npm run dev`

## Environment Variables

See `.env.example` for the full list (MongoDB URI, JWT secrets, ImageKit keys, client URL).

## REST API

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | /api/auth/reg | No | Register |
| POST | /api/auth/log | No | Login |
| POST | /api/auth/refresh | Cookie | Get a new access token |
| POST | /api/auth/logOut | Cookie | Logout and revoke session |
| GET | /api/auth/getme | Yes | Current user |
| GET | /api/auth/users | Yes | All other users (chat list) |
| GET | /api/profile | Yes | Own profile |
| PATCH | /api/profile | Yes | Update name and/or picture (multipart) |
| DELETE | /api/profile/picture | Yes | Reset picture to default |
| POST | /api/messages | Yes | Send a message |
| GET | /api/messages/:userId | Yes | Conversation with a user |

## Socket.IO Events

The connection is authenticated using the access token cookie.

| Event | Direction | Payload | Description |
|---|---|---|---|
| message:send | client to server | `{ receiverId, text }` | Send a message |
| message:new | server to client | message | New message received |
| message:edit | client to server | `{ messageId, text }` | Edit within 15 minutes |
| message:edited | server to client | message | A message was edited |
| message:delete | client to server | `{ messageId }` | Delete within 1 day |
| message:deleted | server to client | `{ _id }` | A message was deleted |

## Security

- Passwords hashed with bcrypt
- JWT in httpOnly cookies, pinned to HS256
- Refresh token stored in the database and cleared on logout
- Input validation with express-validator
- Rate limiting on login and register
- helmet security headers
- File uploads limited by size and type
- Only the sender can edit or delete a message, enforced on the server
- Global error handler that never exposes stack traces

## Project Structure

```
src/
  controller/   request handlers
  Middleware/   auth, validation, upload
  model/        Mongoose schemas
  routes/       route definitions
  socket/       Socket.IO setup and events
  utils/        token and ImageKit helpers
  db/           database connection
```