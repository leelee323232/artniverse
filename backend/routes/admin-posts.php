<?php

use App\Http\Controllers\Api\V1\AdminPostController;
use App\Http\Controllers\Api\V1\PostController;
use App\Http\Controllers\Api\V1\PostLikeController;
use Illuminate\Support\Facades\Route;

Route::get('/posts', [PostController::class, 'index'])->middleware('throttle:60,1');
Route::get('/creators/{creator}/posts', [PostController::class, 'byCreator'])
    ->whereNumber('creator')->middleware('throttle:60,1');

Route::prefix('me/posts')->middleware('auth:sanctum')
    ->controller(PostController::class)->group(function (): void {
        Route::get('/', 'mine')->middleware('throttle:60,1');
        Route::post('/images', 'upload')->middleware('throttle:10,1,creator-post-images');
        Route::post('/', 'store')->middleware('throttle:20,1,creator-post-publish');
    });

Route::prefix('posts')->middleware(['auth:sanctum', 'throttle:60,1'])->controller(PostLikeController::class)
    ->group(function (): void {
        Route::get('/like-statuses', 'statuses');
        Route::get('/{post}/like', 'show')->whereNumber('post');
        Route::put('/{post}/like', 'store')->whereNumber('post')->middleware('throttle:30,1');
        Route::delete('/{post}/like', 'destroy')->whereNumber('post')->middleware('throttle:30,1');
    });

Route::prefix('admin/posts')->middleware(['auth:sanctum', 'throttle:60,1'])
    ->controller(AdminPostController::class)->group(function (): void {
        Route::get('/', 'index');
        Route::post('/images', 'upload')->middleware('throttle:10,1');
        Route::post('/', 'store')->middleware('throttle:20,1');
        Route::get('/{post}', 'show')->whereNumber('post');
        Route::delete('/{post}', 'destroy')->whereNumber('post')->middleware('throttle:20,1');
    });
