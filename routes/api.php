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
// KONKURENCJE
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/competitions', [\App\Http\Controllers\Api\CompetitionController::class, 'index']);
    Route::get('/competitions/{competition}', [\App\Http\Controllers\Api\CompetitionController::class, 'show']);

    Route::middleware(EnsureUserHasRole::class . ':admin')->group(function () {
        Route::post('/competitions', [\App\Http\Controllers\Api\CompetitionController::class, 'store']);
        Route::put('/competitions/{competition}', [\App\Http\Controllers\Api\CompetitionController::class, 'update']);
        Route::patch('/competitions/{competition}/active', [\App\Http\Controllers\Api\CompetitionController::class, 'setActive']);
    });
});
// ZAWODY
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin,operator',
])->group(function () {
    Route::get('/events', [\App\Http\Controllers\Api\EventController::class, 'index']);
    Route::get('/events/{event}', [\App\Http\Controllers\Api\EventController::class, 'show']);
    Route::post('/events', [\App\Http\Controllers\Api\EventController::class, 'store']);
    Route::put('/events/{event}', [\App\Http\Controllers\Api\EventController::class, 'update']);

    Route::patch('/events/{event}/active', [\App\Http\Controllers\Api\EventController::class, 'setActive']);
    Route::patch('/events/{event}/registration', [\App\Http\Controllers\Api\EventController::class, 'setRegistrationStatus']);
    Route::post('/events/{event}/complete', [\App\Http\Controllers\Api\EventController::class, 'complete']);
});
// REJESTRACJA, PLATNOSCI I ZWROTY
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin,operator',
])->group(function () {
    Route::get('/events/{event}/registrations', [
        \App\Http\Controllers\Api\EventRegistrationController::class,
        'index'
    ]);

    Route::post('/events/{event}/registrations', [
        \App\Http\Controllers\Api\EventRegistrationController::class,
        'store'
    ]);

    Route::post(
        '/events/{event}/registrations/{registration}/starts/{start}/withdraw',
        [
            \App\Http\Controllers\Api\EventRegistrationController::class,
            'withdrawStart'
        ]
    );

    Route::post(
        '/events/{event}/registrations/{registration}/withdraw-starts',
        [
            \App\Http\Controllers\Api\EventRegistrationController::class,
            'withdrawStarts'
        ]
    );

    Route::get(
        '/events/{event}/financial-summary',
        [
            \App\Http\Controllers\Api\EventRegistrationController::class,
            'financialSummary'
        ]
    );
});
// KARTY STARTOWE I WYNIKI
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin,operator',
])->group(function () {
    Route::get('/events/{event}/scorecards', [
        \App\Http\Controllers\Api\ScorecardController::class,
        'index'
    ]);

    Route::get('/scorecards/{code}', [
        \App\Http\Controllers\Api\ScorecardController::class,
        'show'
    ]);

    Route::post('/scorecards/{code}/printed', [
        \App\Http\Controllers\Api\ScorecardController::class,
        'markPrinted'
    ]);

    Route::put('/scorecards/{code}/result', [
        \App\Http\Controllers\Api\ScorecardController::class,
        'saveStandard'
    ]);

    Route::put('/scorecards/{code}/poper-result', [
        \App\Http\Controllers\Api\ScorecardController::class,
        'savePoper'
    ]);
});
// OPŁATY CZŁONKOWSKIE KLUBU GILZA PLESZEW - TYLKO ADMIN
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin',
])->prefix('admin')->group(function () {
    Route::get('/club-membership-fees', [
        \App\Http\Controllers\Api\ClubMembershipFeeController::class,
        'index'
    ]);

    Route::post('/club-membership-fees/{membership}/payments', [
        \App\Http\Controllers\Api\ClubMembershipFeeController::class,
        'storePayment'
    ]);
});

// Konfiguracja rodzajów opłat klubowych i cennika
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin',
])->prefix('admin')->group(function () {
    Route::post('/club-fee-types', [
        \App\Http\Controllers\Api\ClubMembershipFeeController::class,
        'storeType'
    ]);

    Route::patch('/club-fee-types/{feeType}', [
        \App\Http\Controllers\Api\ClubMembershipFeeController::class,
        'updateType'
    ]);

    Route::put('/club-fee-types/{feeType}/prices/{year}', [
        \App\Http\Controllers\Api\ClubMembershipFeeController::class,
        'storePrice'
    ]);
});
