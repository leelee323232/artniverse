<?php

use App\Http\Controllers\Api\V1\CreatorProductController;
use App\Http\Controllers\Api\V1\CreatorDashboardController;
use App\Http\Controllers\Api\V1\CreatorProductSubmissionController;
use App\Http\Controllers\Api\V1\CreatorSuperSubscriptionController;
use App\Http\Controllers\Api\V1\CreatorWalletController;
use Illuminate\Support\Facades\Route;

Route::get('/me/products', [CreatorProductController::class, 'index'])
    ->middleware(['auth:sanctum', 'throttle:60,1'])
    ->name('api.v1.me.products');

Route::get('/me/creator-dashboard', CreatorDashboardController::class)
    ->middleware(['auth:sanctum', 'throttle:60,1'])
    ->name('api.v1.me.creator-dashboard');

Route::get('/me/creator-wallet', CreatorWalletController::class)
    ->middleware(['auth:sanctum', 'throttle:60,1'])
    ->name('api.v1.me.creator-wallet');

Route::get('/me/super-subscription', [CreatorSuperSubscriptionController::class, 'show'])
    ->middleware(['auth:sanctum', 'throttle:60,1'])
    ->name('api.v1.me.super-subscription.show');

Route::patch('/me/super-subscription', [CreatorSuperSubscriptionController::class, 'update'])
    ->middleware(['auth:sanctum', 'throttle:30,1,creator-super-subscription'])
    ->name('api.v1.me.super-subscription.update');

Route::post('/me/product-submissions', CreatorProductSubmissionController::class)
    ->middleware(['auth:sanctum', 'throttle:10,1,creator-product-submissions'])
    ->name('api.v1.me.product-submissions.store');
