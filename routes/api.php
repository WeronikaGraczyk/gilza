<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AdminUserController;
use App\Http\Middleware\EnsureUserHasRole;

// Informacje o zalogowanym użytkowniku
Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

// Logowanie
Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:5,1');

// Funkcje dostępne po zalogowaniu
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/me', [AuthController::class, 'me']);

    Route::put('/change-password', [AuthController::class, 'changePassword']);

    // Funkcje tylko dla administratora
    Route::middleware(EnsureUserHasRole::class . ':admin')
        ->prefix('admin')
        ->group(function () {

            Route::get('/users', [AdminUserController::class, 'index']);

            Route::post('/users', [AdminUserController::class, 'store']);

            Route::put('/users/{user}/reset-password', [AdminUserController::class, 'resetPassword']);

            Route::patch('/users/{user}/active', [AdminUserController::class, 'setActive']);

        });
});