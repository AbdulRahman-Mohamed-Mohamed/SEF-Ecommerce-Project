import "dotenv/config";

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import jwt from "jsonwebtoken";

import User from "../models/User.model.js";
import Product from "../models/Product.model.js";
import Cart from "../models/Cart.model.js";
import Order from "../models/Order.model.js";

process.env.NODE_ENV = "test";

const { default: app } = await import("../app.js");

let mongoServer;

before(async () => {
    mongoServer = await MongoMemoryReplSet.create({
        replSet: {
            count: 1,
        },
    });

    await mongoose.connect(mongoServer.getUri("sef_ecommerce_test"));
});

after(async () => {
    await mongoose.disconnect();

    if (mongoServer) {
        await mongoServer.stop();
    }
});

test("GET / should return API status", async () => {
    const response = await request(app).get("/");

    assert.equal(response.status, 200);

    assert.deepEqual(response.body, {
        message: "SEF Ecommerce API is running",
    });
});

test("User password should be hashed before saving", async () => {
    const plainPassword = "TestPassword123";

    const user = await User.create({
        username: "Test User",
        email: "test-user@example.com",
        password: plainPassword,
    });

    assert.notEqual(user.password, plainPassword);

    assert.equal(await user.comparePassword(plainPassword), true);

    assert.equal(await user.comparePassword("WrongPassword123"), false);
});

test("Product should generate a unique slug", async () => {
    const productData = {
        name: "Test Product",
        shortDescription: "Test short description",
        description: "Test product description",
        price: 100,
        stock: 10,
        images: [
            {
                public_id: "test-image",
                url: "https://example.com/test-image.jpg",
            },
        ],
        category: "electronics",
        createdBy: new mongoose.Types.ObjectId(),
    };

    const firstProduct = await Product.create(productData);

    const secondProduct = await Product.create(productData);

    assert.equal(firstProduct.slug, "test-product");
    assert.equal(secondProduct.slug, "test-product-1");
});

test("Product should calculate average rating correctly", () => {
    const product = new Product({
        reviews: [
            {
                user: new mongoose.Types.ObjectId(),
                rating: 5,
                comment: "Excellent",
            },
            {
                user: new mongoose.Types.ObjectId(),
                rating: 4,
                comment: "Very good",
            },
            {
                user: new mongoose.Types.ObjectId(),
                rating: 3,
                comment: "Good",
            },
        ],
    });

    product.calcAverageRating();

    assert.equal(product.numReviews, 3);
    assert.equal(product.averageRating, 4);
});

test("Cart should calculate subtotal and percentage discount", () => {
    const cart = new Cart({
        user: new mongoose.Types.ObjectId(),
        items: [
            {
                product: new mongoose.Types.ObjectId(),
                name: "Product One",
                image: "https://example.com/one.jpg",
                price: 10,
                quantity: 2,
            },
            {
                product: new mongoose.Types.ObjectId(),
                name: "Product Two",
                image: "https://example.com/two.jpg",
                price: 5,
                quantity: 1,
            },
        ],
        coupon: {
            code: "SAVE20",
            discountType: "percentage",
            discountValue: 20,
        },
    });

    assert.equal(cart.subtotal, 25);
    assert.equal(cart.discountAmount, 5);
    assert.equal(cart.total, 20);
    assert.equal(cart.itemCount, 3);
});

test("Cart should not apply fixed discount greater than subtotal", () => {
    const cart = new Cart({
        user: new mongoose.Types.ObjectId(),
        items: [
            {
                product: new mongoose.Types.ObjectId(),
                name: "Product One",
                image: "https://example.com/one.jpg",
                price: 30,
                quantity: 1,
            },
        ],
        coupon: {
            code: "SAVE50",
            discountType: "fixed",
            discountValue: 50,
        },
    });

    assert.equal(cart.subtotal, 30);
    assert.equal(cart.discountAmount, 30);
    assert.equal(cart.total, 0);
});

test("GET /api/users/me should reject requests without a token", async () => {
    const response = await request(app).get("/api/users/me");

    assert.equal(response.status, 401);
    assert.equal(response.body.message, "Unauthorized: Token is required");
});

test("GET /api/users/me should reject an invalid authorization format", async () => {
    const response = await request(app)
        .get("/api/users/me")
        .set("Authorization", "InvalidToken");

    assert.equal(response.status, 401);
    assert.equal(
        response.body.message,
        "Unauthorized: Invalid authorization format",
    );
});

test("Customer should not access admin user routes", async () => {
    const user = await User.create({
        username: "Test Customer",
        email: "test-customer@example.com",
        password: "TestPassword123",
        role: "customer",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: user._id.toString(),
            tokenVersion: user.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const response = await request(app)
        .get("/api/users/all")
        .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 403);
    assert.equal(response.body.message, "HTTP 403 Forbidden");
});

test("Authenticated customer should access their own profile", async () => {
    const user = await User.create({
        username: "Profile Customer",
        email: "profile-customer@example.com",
        password: "TestPassword123",
        role: "customer",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: user._id.toString(),
            tokenVersion: user.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const response = await request(app)
        .get("/api/users/me")
        .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.message, "Profile retrieved successfully");

    assert.equal(response.body.user.email, user.email);
    assert.equal(response.body.user.username, user.username);

    assert.equal("password" in response.body.user, false);
    assert.equal("tokenVersion" in response.body.user, false);
    assert.equal("resetPasswordToken" in response.body.user, false);
    assert.equal("resetPasswordExpire" in response.body.user, false);
});

test("Authenticated admin should access all users", async () => {
    const admin = await User.create({
        username: "Test Admin",
        email: "test-admin@example.com",
        password: "TestPassword123",
        role: "admin",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: admin._id.toString(),
            tokenVersion: admin.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const response = await request(app)
        .get("/api/users/all?page=1&limit=10")
        .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.message, "Users retrieved successfully");

    assert.ok(Array.isArray(response.body.users));

    assert.ok(response.body.users.some((user) => user.email === admin.email));

    assert.ok(response.body.pagination);
    assert.equal(response.body.pagination.currentPage, 1);
    assert.equal(response.body.pagination.limit, 10);

    for (const user of response.body.users) {
        assert.equal("password" in user, false);
        assert.equal("tokenVersion" in user, false);
        assert.equal("resetPasswordToken" in user, false);
        assert.equal("resetPasswordExpire" in user, false);
    }
});

test("Unknown routes should return 404", async () => {
    const response = await request(app).get("/this-route-does-not-exist");

    assert.equal(response.status, 404);
    assert.equal(response.body.message, "Route not found");
});

test("Product upload should reject unsupported file types", async () => {
    const admin = await User.create({
        username: "Upload Test Admin",
        email: "upload-test-admin@example.com",
        password: "TestPassword123",
        role: "admin",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: admin._id.toString(),
            tokenVersion: admin.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const response = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${token}`)
        .attach("images", Buffer.from("Not an image"), {
            filename: "test.txt",
            contentType: "text/plain",
        });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.message,
        "Only JPEG, JPG, PNG, and WEBP images are allowed",
    );
});

test("Product upload should reject files larger than 5MB", async () => {
    const admin = await User.create({
        username: "Large Upload Admin",
        email: "large-upload-admin@example.com",
        password: "TestPassword123",
        role: "admin",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: admin._id.toString(),
            tokenVersion: admin.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const largeFile = Buffer.alloc(5 * 1024 * 1024 + 1);

    const response = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${token}`)
        .attach("images", largeFile, {
            filename: "large-image.jpg",
            contentType: "image/jpeg",
        });

    assert.equal(response.status, 413);
    assert.equal(
        response.body.message,
        "Uploaded file exceeds the maximum allowed size",
    );
});

test("Public users should not access inactive product details", async () => {
    const admin = await User.create({
        username: "Inactive Product Admin",
        email: "inactive-product-admin@example.com",
        password: "TestPassword123",
        role: "admin",
        isVerified: true,
    });

    const product = await Product.create({
        name: "Inactive Test Product",
        shortDescription: "Test product",
        description: "Product used for inactive product testing",
        price: 100,
        stock: 10,
        images: [
            {
                public_id: "test/inactive-product",
                url: "https://example.com/inactive-product.jpg",
            },
        ],
        category: "electronics",
        createdBy: admin._id,
        isActive: false,
    });

    const response = await request(app).get(`/api/products/${product._id}`);

    assert.equal(response.status, 404);
    assert.equal(response.body.message, "Product not found");
});

test("Deleted products should be removed from the cart when retrieving it", async () => {
    const user = await User.create({
        username: "Cart Cleanup Customer",
        email: "cart-cleanup@example.com",
        password: "TestPassword123",
        role: "customer",
        isVerified: true,
    });

    const product = await Product.create({
        name: "Deleted Cart Product",
        shortDescription: "Test product",
        description: "Product used for cart cleanup testing",
        price: 100,
        stock: 10,
        images: [
            {
                public_id: "test/deleted-cart-product",
                url: "https://example.com/deleted-cart-product.jpg",
            },
        ],
        category: "electronics",
        createdBy: user._id,
    });

    const cart = await Cart.create({
        user: user._id,
        items: [
            {
                product: product._id,
                name: product.name,
                image: product.images[0].url,
                price: product.price,
                quantity: 2,
            },
        ],
        coupon: {
            code: "SAVE10",
            discountType: "percentage",
            discountValue: 10,
        },
    });

    await Product.deleteOne({ _id: product._id });

    const token = jwt.sign(
        {
            sub: user._id.toString(),
            tokenVersion: user.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const response = await request(app)
        .get("/api/carts")
        .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.cart.items.length, 0);
    assert.equal(response.body.cart.coupon, null);

    const updatedCart = await Cart.findById(cart._id);

    assert.equal(updatedCart.items.length, 0);
    assert.equal(updatedCart.coupon, null);
});

test("Product details should reject an invalid product ID", async () => {
    const response = await request(app).get("/api/products/invalid-id");

    assert.equal(response.status, 400);
});

test("Product reviews should reject an invalid product ID", async () => {
    const response = await request(app).get("/api/products/invalid-id/reviews");

    assert.equal(response.status, 400);
});

test("Product review deletion should reject an invalid review ID", async () => {
    const user = await User.create({
        username: "Invalid Review Test",
        email: "invalid-review-test@example.com",
        password: "TestPassword123",
        role: "customer",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: user._id.toString(),
            tokenVersion: user.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const validProductId = new mongoose.Types.ObjectId().toString();

    const response = await request(app)
        .delete(`/api/products/${validProductId}/reviews/invalid-id`)
        .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 400);
});

test("Customer should not access admin orders routes", async () => {
    const user = await User.create({
        username: "Orders Access Customer",
        email: "orders-access-customer@example.com",
        password: "TestPassword123",
        role: "customer",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: user._id.toString(),
            tokenVersion: user.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const response = await request(app)
        .get("/api/admin")
        .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 403);
});

test("Authenticated admin should access all orders", async () => {
    const admin = await User.create({
        username: "Orders Test Admin",
        email: "orders-test-admin@example.com",
        password: "TestPassword123",
        role: "admin",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: admin._id.toString(),
            tokenVersion: admin.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const response = await request(app)
        .get("/api/admin?page=1&limit=10")
        .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.message, "Orders retrieved successfully");

    assert.ok(Array.isArray(response.body.orders));
    assert.ok(response.body.pagination);

    assert.equal(response.body.pagination.currentPage, 1);
    assert.equal(response.body.pagination.limit, 10);
});

test("Admin should not skip order status transitions", async () => {
    const admin = await User.create({
        username: "Invalid Transition Admin",
        email: "invalid-transition-admin@example.com",
        password: "TestPassword123",
        role: "admin",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: admin._id.toString(),
            tokenVersion: admin.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const order = await Order.create({
        user: admin._id,
        items: [
            {
                product: new mongoose.Types.ObjectId(),
                name: "Test Product",
                price: 100,
                quantity: 1,
                image: "https://example.com/product.jpg",
            },
        ],
        shippingAddress: {
            fullName: "Test Customer",
            phone: "01000000000",
            country: "Egypt",
            city: "Cairo",
            address: "Test Street",
            postalCode: "12345",
        },
        subtotal: 100,
        shippingFee: 50,
        tax: 14,
        totalPrice: 164,
        status: "pending",
    });

    const response = await request(app)
        .patch(`/api/admin/${order._id}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send({
            status: "shipped",
        });

    assert.equal(response.status, 400);

    const updatedOrder = await Order.findById(order._id);

    assert.equal(updatedOrder.status, "pending");
});

test("Admin cancellation should restore product stock", async () => {
    const admin = await User.create({
        username: "Cancel Order Admin",
        email: "cancel-order-admin@example.com",
        password: "TestPassword123",
        role: "admin",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: admin._id.toString(),
            tokenVersion: admin.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const product = await Product.create({
        name: "Cancellation Test Product",
        shortDescription: "Test product",
        description: "Product used for order cancellation testing",
        price: 100,
        stock: 5,
        images: [
            {
                public_id: "test/cancellation-product",
                url: "https://example.com/cancellation-product.jpg",
            },
        ],
        category: "electronics",
        createdBy: admin._id,
    });

    const order = await Order.create({
        user: admin._id,
        items: [
            {
                product: product._id,
                name: product.name,
                price: product.price,
                quantity: 2,
                image: product.images[0].url,
            },
        ],
        shippingAddress: {
            fullName: "Test Customer",
            phone: "01000000000",
            country: "Egypt",
            city: "Cairo",
            address: "Test Street",
            postalCode: "12345",
        },
        subtotal: 200,
        shippingFee: 50,
        tax: 28,
        totalPrice: 278,
        status: "pending",
    });

    const response = await request(app)
        .patch(`/api/admin/${order._id}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send({
            status: "cancelled",
        });

    assert.equal(response.status, 200);

    const updatedOrder = await Order.findById(order._id);
    const updatedProduct = await Product.findById(product._id);

    assert.equal(updatedOrder.status, "cancelled");
    assert.ok(updatedOrder.cancelledAt);

    assert.equal(updatedProduct.stock, 7);
});

test("Delivering a cash order should mark payment as paid", async () => {
    const admin = await User.create({
        username: "Deliver Order Admin",
        email: "deliver-order-admin@example.com",
        password: "TestPassword123",
        role: "admin",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: admin._id.toString(),
            tokenVersion: admin.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const order = await Order.create({
        user: admin._id,
        items: [
            {
                product: new mongoose.Types.ObjectId(),
                name: "Delivery Test Product",
                price: 100,
                quantity: 1,
                image: "https://example.com/delivery-product.jpg",
            },
        ],
        shippingAddress: {
            fullName: "Test Customer",
            phone: "01000000000",
            country: "Egypt",
            city: "Cairo",
            address: "Test Street",
            postalCode: "12345",
        },
        paymentMethod: "cash",
        paymentStatus: "pending",
        subtotal: 100,
        shippingFee: 50,
        tax: 14,
        totalPrice: 164,
        status: "shipped",
    });

    const response = await request(app)
        .patch(`/api/admin/${order._id}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send({
            status: "delivered",
        });

    assert.equal(response.status, 200);

    const updatedOrder = await Order.findById(order._id);

    assert.equal(updatedOrder.status, "delivered");
    assert.equal(updatedOrder.paymentStatus, "paid");
    assert.ok(updatedOrder.deliveredAt);
    assert.ok(updatedOrder.paidAt);
});

test("Admin should not return an unpaid order", async () => {
    const admin = await User.create({
        username: "Return Order Admin",
        email: "return-order-admin@example.com",
        password: "TestPassword123",
        role: "admin",
        isVerified: true,
    });

    const token = jwt.sign(
        {
            sub: admin._id.toString(),
            tokenVersion: admin.tokenVersion,
        },
        process.env.JWT_SECRET,
    );

    const order = await Order.create({
        user: admin._id,
        items: [
            {
                product: new mongoose.Types.ObjectId(),
                name: "Return Test Product",
                price: 100,
                quantity: 1,
                image: "https://example.com/return-product.jpg",
            },
        ],
        shippingAddress: {
            fullName: "Test Customer",
            phone: "01000000000",
            country: "Egypt",
            city: "Cairo",
            address: "Test Street",
            postalCode: "12345",
        },
        paymentMethod: "cash",
        paymentStatus: "pending",
        subtotal: 100,
        shippingFee: 50,
        tax: 14,
        totalPrice: 164,
        status: "delivered",
    });

    const response = await request(app)
        .patch(`/api/admin/${order._id}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send({
            status: "returned",
        });

    assert.equal(response.status, 409);
    assert.equal(response.body.message, "Only paid orders can be refunded");

    const updatedOrder = await Order.findById(order._id);

    assert.equal(updatedOrder.status, "delivered");
    assert.equal(updatedOrder.paymentStatus, "pending");
    assert.equal(updatedOrder.refundedAt, null);
});
