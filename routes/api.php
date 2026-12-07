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
/*
|--------------------------------------------------------------------------
| KLUBY I ZAWODNICY
|--------------------------------------------------------------------------
*/

Route::middleware('auth:sanctum')->group(function () {

    // Kluby - odczyt dla zalogowanych
    Route::get('/clubs', [\App\Http\Controllers\Api\ClubController::class, 'index']);
    Route::get('/clubs/{club}', [\App\Http\Controllers\Api\ClubController::class, 'show']);

    // Kluby - zarządzanie tylko przez administratora
    Route::middleware(EnsureUserHasRole::class . ':admin')->group(function () {
        Route::post('/clubs', [\App\Http\Controllers\Api\ClubController::class, 'store']);
        Route::put('/clubs/{club}', [\App\Http\Controllers\Api\ClubController::class, 'update']);
        Route::patch('/clubs/{club}/active', [\App\Http\Controllers\Api\ClubController::class, 'setActive']);
    });

    // Zawodnicy - administrator i operator
    Route::middleware(EnsureUserHasRole::class . ':admin,operator')->group(function () {
        Route::get('/athletes', [\App\Http\Controllers\Api\AthleteController::class, 'index']);
        Route::post('/athletes', [\App\Http\Controllers\Api\AthleteController::class, 'store']);
        Route::get('/athletes/{athlete}', [\App\Http\Controllers\Api\AthleteController::class, 'show']);
        Route::put('/athletes/{athlete}', [\App\Http\Controllers\Api\AthleteController::class, 'update']);
        Route::patch('/athletes/{athlete}/active', [\App\Http\Controllers\Api\AthleteController::class, 'setActive']);
    });

});