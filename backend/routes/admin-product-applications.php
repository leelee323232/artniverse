<?php

use App\Http\Controllers\Api\V1\AdminProductApplicationController;
use Illuminate\Support\Facades\Route;

Route::prefix('admin/product-applications')->middleware(['auth:sanctum', 'throttle:60,1'])
    ->controller(AdminProductApplicationController::class)->group(function (): void {
        Route::get('/', 'index');
        Route::get('/{application}/template-file', 'download')->whereNumber('application');
        Route::patch('/{application}/review', 'review')->whereNumber('application');
    });
