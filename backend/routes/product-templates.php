<?php

use App\Http\Controllers\Api\V1\ProductTemplateController;
use Illuminate\Support\Facades\Route;

Route::prefix('admin/product-templates')->middleware(['auth:sanctum', 'throttle:90,1'])
    ->controller(ProductTemplateController::class)->group(function (): void {
        Route::get('/', 'index');
        Route::post('/', 'store')->middleware('throttle:20,1,admin-product-template-write');
        Route::patch('/{template}', 'update')->middleware('throttle:20,1,admin-product-template-write');
        Route::patch('/{template}/status', 'status');
        Route::get('/{template}/file', 'adminFile');
    });

Route::prefix('me/product-templates')->middleware(['auth:sanctum', 'throttle:60,1'])
    ->controller(ProductTemplateController::class)->group(function (): void {
        Route::get('/', 'options');
        Route::get('/{template}/file', 'creatorFile');
    });
