# SEF Ecommerce API

A RESTful e-commerce backend built with **Node.js**, **Express 5**, **MongoDB**, and **Mongoose** as part of the SEF Academy backend training project. The API provides customer authentication and account management, product catalog and reviews, shopping carts and coupons, order processing, wishlists, and administrative operations.

> **Project scope:** The current submission supports **Cash on Delivery (COD)** orders. Stripe and other online payment integrations are not implemented in this version and are outside the scope of the current submission.

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Running the API](#running-the-api)
- [Authentication and Authorization](#authentication-and-authorization)
- [API Overview](#api-overview)
- [Business Logic and Implementation Notes](#business-logic-and-implementation-notes)
- [Image Uploads](#image-uploads)
- [Error Handling and Rate Limiting](#error-handling-and-rate-limiting)
- [Testing](#testing)
- [Scope and Differences from the Academy Document](#scope-and-differences-from-the-academy-document)

## Features

- **Authentication:** OTP-based registration and email verification, login, logout, password change, and forgot-password/reset flows.
- **Role-based access control:** Customer and administrator roles, with protected routes and administrator-only operations.
- **User management:** Customer profile retrieval and updates, plus administrator user creation, listing, retrieval, updates, and deletion.
- **Product catalog:** Product listing, filtering, searching, product details, and administrator product CRUD operations.
- **Product images:** Multiple image uploads to Cloudinary, selective image removal/replacement during updates, and image cleanup when a product is deleted.
- **Product reviews:** Authenticated customers can add reviews; reviews can be removed by their author or an administrator.
- **Shopping cart:** Add, update, remove, and clear cart items, with inventory adjustments and calculated cart totals.
- **Coupons:** Percentage and fixed-value coupons.
- **Wishlist:** Add, view, remove, and clear saved products.
- **Orders:** COD checkout, customer order history and cancellation, and administrator order management with controlled status transitions.
- **Admin dashboard:** Revenue, order, product, customer, and recent-order statistics using MongoDB aggregation.
- **Transactional email:** Registration and password-reset OTPs, order confirmations, and order status notifications through Nodemailer.
- **Security and validation:** Joi request validation, JWT authentication, password hashing, rate limiting, and centralized handling of unknown routes and errors.

## Technology Stack

| Technology                      | Purpose                                          |
| ------------------------------- | ------------------------------------------------ |
| Node.js                         | JavaScript runtime                               |
| Express.js 5                    | HTTP server, routing, and middleware             |
| MongoDB                         | Database                                         |
| Mongoose                        | ODM, schemas, models, and database operations    |
| JSON Web Token (`jsonwebtoken`) | Authentication tokens                            |
| `bcryptjs`                      | Password and OTP hashing/comparison              |
| Joi                             | Request payload, query, and parameter validation |
| Cloudinary                      | Product image storage                            |
| Multer                          | Multipart image upload handling                  |
| Nodemailer                      | Transactional email delivery                     |
| `express-rate-limit`            | API and authentication rate limiting             |
| `slugify`                       | Product slug generation                          |
| `validator`                     | String validation utilities                      |
| `dotenv`                        | Load environment variables from `.env`           |
| `node:test`                     | Built-in Node.js test runner                     |
| Supertest                       | HTTP-level API testing                           |
| `mongodb-memory-server`         | In-memory replica set for automated tests        |
| ESLint                          | Code linting                                     |

## Project Structure

```text
SEF-Ecommerce-Project/
├── app.js                         # Express app configuration and route mounting
├── index.js                       # Environment loading, database connection, server startup
├── config/
│   └── cloudinary.js              # Cloudinary configuration
├── DB/
│   └── mongoose.js                # MongoDB connection
├── controllers/                   # Business logic for API resources
├── middlewares/                   # Authentication, validation, uploads, rate limits, errors
├── models/                        # Mongoose schemas and models
├── routes/                        # Express route definitions
├── utils/                         # Cloudinary and email utility functions
├── validation/                    # Joi validation schemas
├── tests/
│   └── app.test.js                # Automated API and model tests
├── .env.example                   # Environment variable template
├── eslint.config.js               # ESLint configuration
├── package.json                   # Dependencies and npm scripts
└── README.md
```

## Prerequisites

- **Node.js 24.x** (the version used to run and verify this project).
- npm (included with Node.js).
- A MongoDB database. Use MongoDB Atlas or a MongoDB deployment configured as a **replica set**, because order and inventory operations use Mongoose transactions.
- A Cloudinary account for product image uploads.
- SMTP credentials for email-based features (for example, a Gmail app password).

## Installation and Setup

1. Clone the repository and enter the project directory:

    ```bash
    git clone https://github.com/AbdulRahman-Mohamed-Mohamed/SEF-Ecommerce-Project.git
    cd SEF-Ecommerce-Project
    ```

2. Install dependencies:

    ```bash
    npm install
    ```

3. Create a `.env` file in the project root by copying `.env.example`.

    **Windows PowerShell:**

    ```powershell
    Copy-Item .env.example .env
    ```

    **macOS / Linux / Git Bash:**

    ```bash
    cp .env.example .env
    ```

4. Set the environment variables described below. Do not commit `.env` or put real credentials in source control.

5. Make sure the MongoDB URI points to a replica-set-capable deployment, then start the API using one of the commands in [Running the API](#running-the-api).

## Environment Variables

| Variable                | Description                                                          | Required for                      |
| ----------------------- | -------------------------------------------------------------------- | --------------------------------- |
| `PORT`                  | HTTP server port. Defaults to `5000` when omitted.                   | Optional; server                  |
| `NODE_ENV`              | Runtime environment, such as `development`, `test`, or `production`. | Recommended                       |
| `MONGO_URI`             | MongoDB connection string.                                           | Running the API                   |
| `JWT_SECRET`            | Secret used to sign and verify JWTs.                                 | Authentication and tests          |
| `JWT_EXPIRE`            | JWT lifetime. Defaults to `7d` when omitted.                         | Optional; authentication          |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name.                                               | Running the API and image uploads |
| `CLOUDINARY_API_KEY`    | Cloudinary API key.                                                  | Running the API and image uploads |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret.                                               | Running the API and image uploads |
| `EMAIL_HOST`            | SMTP server host.                                                    | Email delivery                    |
| `EMAIL_PORT`            | SMTP server port (for example, `465` or `587`).                      | Email delivery                    |
| `EMAIL_USER`            | SMTP account username/address.                                       | Email delivery                    |
| `EMAIL_PASS`            | SMTP password or provider app password.                              | Email delivery                    |

Example `.env` template (replace every placeholder with your own values):

```env
# Server
PORT=5000
NODE_ENV=development

# Database
MONGO_URI=mongodb_connection_string

# JWT
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRE=7d

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Email (Nodemailer)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=465
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_gmail_app_password
```

The three Cloudinary variables are checked during application initialization outside the test environment. Email credentials are needed for OTP and transactional email delivery. Never publish real secrets.

## Running the API

Start the development server with Nodemon:

```bash
npm run dev
```

Start the server normally:

```bash
npm start
```

The default local base URL is:

```text
http://localhost:5000
```

The root endpoint can be used to check that the Express application is responding:

```http
GET /
```

Expected response:

```json
{
    "message": "SEF Ecommerce API is running"
}
```

## Authentication and Authorization

The API uses **JWT Bearer authentication**. After a successful login, the response contains a token. Send it with protected requests using the HTTP header:

```http
Authorization: Bearer <token>
```

The API does not use an HTTP-only cookie for this login flow.

Two roles are supported:

- **customer:** Can use customer-facing profile, product review, cart, wishlist, and order endpoints.
- **admin:** Can perform administrator operations, including user and product management, viewing carts and wishlists, dashboard statistics, and managing orders.

Passwords are hashed before being stored. Registration requires email OTP verification before the account can log in. Logout and password changes invalidate existing tokens through the user's token-version value.

## API Overview

All resource endpoints below are prefixed with `/api`. For example, the full login URL is `POST http://localhost:5000/api/auth/login`.

`Public` means no JWT is required. `Authenticated` means a valid Bearer token is required. `Admin` means the authenticated user must have the administrator role.

### Authentication — `/api/auth`

| Method | Endpoint                      | Access        | Description                                         |
| ------ | ----------------------------- | ------------- | --------------------------------------------------- |
| POST   | `/register/send-otp`          | Public        | Start registration and send an email OTP.           |
| POST   | `/verify-otp`                 | Public        | Verify the registration OTP and create the account. |
| POST   | `/login`                      | Public        | Authenticate and receive a JWT.                     |
| POST   | `/logout`                     | Authenticated | Log out and invalidate the current token version.   |
| PATCH  | `/change-password`            | Authenticated | Change the current user's password.                 |
| POST   | `/forgot-password/send-otp`   | Public        | Request a password-reset OTP.                       |
| POST   | `/forgot-password/verify-otp` | Public        | Verify the password-reset OTP.                      |
| POST   | `/forgot-password/reset`      | Public        | Reset the password using the reset token.           |

### Users — `/api/users`

| Method | Endpoint | Access        | Description                             |
| ------ | -------- | ------------- | --------------------------------------- |
| GET    | `/me`    | Authenticated | Get the current user's profile.         |
| PATCH  | `/me`    | Authenticated | Update the current user's profile.      |
| POST   | `/add`   | Admin         | Create a user from the admin interface. |
| GET    | `/all`   | Admin         | Get the paginated user list.            |
| GET    | `/:id`   | Admin         | Get a user by ID.                       |
| PATCH  | `/:id`   | Admin         | Update a user.                          |
| DELETE | `/:id`   | Admin         | Delete a user.                          |

### Products and Reviews — `/api/products`

| Method | Endpoint            | Access               | Description                                                           |
| ------ | ------------------- | -------------------- | --------------------------------------------------------------------- |
| GET    | `/`                 | Public               | List active products with supported filters, sorting, and pagination. |
| GET    | `/search`           | Public               | Search products using supported search and filter parameters.         |
| GET    | `/:id`              | Public               | Get an active product by ID.                                          |
| POST   | `/`                 | Admin                | Create a product and upload its images.                               |
| PUT    | `/update/:id`       | Admin                | Update product data and manage its images.                            |
| DELETE | `/:id`              | Admin                | Delete a product and its Cloudinary images.                           |
| POST   | `/:id/reviews`      | Authenticated        | Add a review to a product.                                            |
| DELETE | `/:id/reviews/:rid` | Review owner / Admin | Delete a product review. A valid authenticated token is required.     |
| GET    | `/:id/reviews`      | Public               | Get a product's reviews.                                              |

### Cart — `/api/carts`

| Method | Endpoint            | Access        | Description                                      |
| ------ | ------------------- | ------------- | ------------------------------------------------ |
| GET    | `/`                 | Authenticated | Get the current user's cart (created if needed). |
| POST   | `/items`            | Authenticated | Add a product to the cart.                       |
| PATCH  | `/items`            | Authenticated | Update a cart item's quantity.                   |
| DELETE | `/items/:productId` | Authenticated | Remove a product from the cart.                  |
| POST   | `/coupon`           | Authenticated | Apply a coupon.                                  |
| DELETE | `/coupon`           | Authenticated | Remove the applied coupon.                       |
| DELETE | `/clear`            | Authenticated | Clear cart items and the coupon.                 |

Available coupons:

| Code     | Discount                             |
| -------- | ------------------------------------ |
| `SAVE10` | 10% off                              |
| `SAVE20` | 20% off                              |
| `SAVE50` | 50% off                              |
| `SAVE80` | 80% off                              |
| `OFF50`  | 50 EGP off (up to the cart subtotal) |

### Orders — `/api/orders`

| Method | Endpoint         | Access        | Description                                                                    |
| ------ | ---------------- | ------------- | ------------------------------------------------------------------------------ |
| POST   | `/`              | Authenticated | Create a COD order from the current cart.                                      |
| GET    | `/my`            | Authenticated | Get the current user's orders, with supported pagination and status filtering. |
| GET    | `/my/:id`        | Authenticated | Get an order belonging to the current user.                                    |
| PATCH  | `/my/:id/cancel` | Authenticated | Cancel an eligible customer order and restore stock.                           |

### Wishlist — `/api/wishlists`

| Method | Endpoint             | Access        | Description                         |
| ------ | -------------------- | ------------- | ----------------------------------- |
| GET    | `/my`                | Authenticated | Get the current user's wishlist.    |
| POST   | `/add/:productId`    | Authenticated | Add a product to the wishlist.      |
| DELETE | `/remove/:productId` | Authenticated | Remove a product from the wishlist. |
| DELETE | `/clear`             | Authenticated | Clear the wishlist.                 |

### Admin — `/api/admin`

| Method | Endpoint           | Access | Description                                                |
| ------ | ------------------ | ------ | ---------------------------------------------------------- |
| GET    | `/dashboard`       | Admin  | Get dashboard statistics.                                  |
| GET    | `/carts`           | Admin  | View carts with user and item details.                     |
| GET    | `/wishlists`       | Admin  | Get paginated wishlists.                                   |
| GET    | `/wishlists/stats` | Admin  | Get the top 10 most wishlisted products.                   |
| GET    | `/`                | Admin  | Get orders with supported filters and pagination.          |
| GET    | `/:id`             | Admin  | Get an order by ID.                                        |
| PATCH  | `/:id/status`      | Admin  | Update an order's status according to allowed transitions. |

## Business Logic and Implementation Notes

### Cart and Inventory

- Adding an item to a cart reserves the requested quantity by reducing product stock.
- Increasing or decreasing a cart quantity adjusts stock by the difference.
- Removing an item or clearing the cart restores the reserved stock.
- Cart `subtotal`, `discountAmount`, `total`, and `itemCount` are Mongoose virtuals; they are calculated from the cart data rather than stored as independent database fields.
- If a product has been deleted, stale cart references are cleaned up when the cart is retrieved.

### Checkout and Order Lifecycle

- Checkout currently supports **Cash on Delivery only**.
- Order creation reads the current cart, validates that its products still exist and are active, stores item details as an order snapshot, creates the order, and clears the cart and coupon in a Mongoose transaction.
- Stock is reserved by the cart workflow; it is not deducted a second time during order creation.
- Shipping is `0 EGP` when the subtotal is at least `1000 EGP`; otherwise it is `50 EGP`.
- Tax is calculated as `14%` of the subtotal. The cart coupon discount is applied to the order total.
- Customers can cancel orders while their status is `pending` or `confirmed`; stock is restored when cancellation succeeds.
- Administrators can move orders only through the configured status transitions: `pending` → `confirmed` → `processing` → `shipped` → `delivered` → `returned`, with cancellation allowed from the earlier eligible stages.
- When a COD order is marked as delivered, its payment status is changed to `paid`. A returned order can be marked `refunded` only if it was already paid.

### Admin Dashboard

The admin dashboard uses MongoDB aggregation queries to report revenue, order counts by status, top-selling products, daily revenue and order activity, recent orders, customer counts, and product counts.

### Email Notifications

Nodemailer is used for registration OTPs, password-reset OTPs, order confirmations, and order status notifications. Email delivery depends on valid SMTP settings. An email delivery failure is handled separately from the database operation; for example, an order can be created even if its confirmation email cannot be sent.

## Image Uploads

Product image uploads use **Multer memory storage** and Cloudinary.

- Upload field name: `images`.
- Maximum number of images per upload request: **5**.
- Maximum size per image: **5 MB**.
- Accepted MIME types: JPEG, PNG, and WebP.
- Product image records retain the Cloudinary `public_id` and image URL so images can be managed or deleted later.
- Product creation, update, and deletion include Cloudinary image management.

For product creation or update requests that include images, send the request as `multipart/form-data` and use the `images` field for uploaded files.

## Error Handling and Rate Limiting

- Unknown endpoints return HTTP `404` with a JSON message.
- A centralized Express error middleware handles errors passed through the middleware chain, including Multer upload errors.
- Uploads exceeding the configured file-size limit return HTTP `413`; unsupported image types return HTTP `400`.
- The general API limiter allows up to **100 requests per 15 minutes** per client key.
- Additional rate limits protect login, registration OTP, OTP verification, and password recovery/change operations.
- Request bodies, query parameters, and route parameters are validated with Joi schemas on the applicable routes.

## Testing

Run the automated test suite:

```bash
npm test
```

The suite uses:

- Node.js built-in `node:test` runner.
- Supertest for HTTP requests against the Express application.
- `mongodb-memory-server` with a one-node replica set, allowing transaction-related tests without using the configured development database.

The reviewed project version contains **25 automated tests** covering the root API response, model behavior, authentication and authorization, sensitive user-data handling, 404 responses, upload validation and size limits, product parameter validation, inactive product visibility, cart cleanup, and administrator order operations and status transitions.

The test file sets `NODE_ENV=test` and uses an in-memory MongoDB instance. A `JWT_SECRET` must still be available to the tests (for example, in the local `.env` file). Cloudinary credentials are not required by the test setup.

## Scope and Differences from the Academy Document

The Academy training document describes the broader target project. This README documents the implementation in this repository version. The main scope distinctions are:

- **Stripe is not implemented in this submission.** Orders use Cash on Delivery; no Stripe PaymentIntent or webhook endpoints are provided.
- The authenticated profile endpoints are `GET /api/users/me` and `PATCH /api/users/me`; the project does not expose the Academy document's `GET /api/auth/me` route.
- Administrator order endpoints are mounted under `/api/admin` (`GET /api/admin`, `GET /api/admin/:id`, and `PATCH /api/admin/:id/status`).
- Updating a user through `/api/users/:id` is an administrator-only operation. Customers update their own profile through `/api/users/me`.
- Inventory is reserved and adjusted by cart operations. Order creation uses a transaction to persist the order and clear the cart; it does not deduct the same stock again.

These distinctions are intentional documentation of the current codebase and should not be interpreted as claims that unimplemented features are available.
