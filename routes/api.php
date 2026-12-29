<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AdminUserController;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Controllers\Api\DashboardController;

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

Route::middleware(['auth:sanctum', EnsureUserHasRole::class . ':admin,operator'])->group(function () {

    // Kluby - odczyt dla administratora i operatora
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

        Route::get('/athletes/{athlete}/memberships', [
            \App\Http\Controllers\Api\AthleteController::class,
            'memberships',
        ]);

        Route::put('/athletes/{athlete}', [\App\Http\Controllers\Api\AthleteController::class, 'update']);
        Route::patch('/athletes/{athlete}/active', [\App\Http\Controllers\Api\AthleteController::class, 'setActive']);
    });

});
// KONKURENCJE
Route::middleware(['auth:sanctum', EnsureUserHasRole::class . ':admin,operator'])->group(function () {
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
    // Zamykanie zawodow i historia operacji
    Route::get('/events/{event}/closure-check', [\App\Http\Controllers\Api\EventClosureController::class, 'check']);
    Route::post('/events/{event}/complete', [\App\Http\Controllers\Api\EventClosureController::class, 'complete']);
    Route::post('/events/{event}/reopen', [\App\Http\Controllers\Api\EventClosureController::class, 'reopen']);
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
        '/events/{event}/registrations/{registration}/starts/{start}/transfer',
        [
            \App\Http\Controllers\Api\EventRegistrationController::class,
            'transferStart'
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

// Komunikaty zawodow - operacje administratora
Route::middleware([
    'auth:sanctum',
    \App\Http\Middleware\EnsureUserHasRole::class . ':admin',
])->group(function () {
    Route::get('/events/{event}/document/classification', [\App\Http\Controllers\Api\EventDocumentController::class, 'classification']);
    Route::put('/events/{event}/document/classification-order', [\App\Http\Controllers\Api\EventDocumentController::class, 'saveClassificationOrder']);
    Route::get('/events/{event}/document/validation', [\App\Http\Controllers\Api\EventDocumentController::class, 'validation']);
    Route::get('/events/{event}/document/settings', [\App\Http\Controllers\Api\EventDocumentController::class, 'settings']);
    Route::put('/events/{event}/document/settings', [\App\Http\Controllers\Api\EventDocumentController::class, 'saveSettings']);
    Route::get('/events/{event}/document/preview', [\App\Http\Controllers\Api\EventDocumentController::class, 'preview']);
    Route::get('/events/{event}/document/versions', [\App\Http\Controllers\Api\EventDocumentController::class, 'versions']);
    Route::post('/events/{event}/document/publish', [\App\Http\Controllers\Api\EventDocumentController::class, 'publish']);
});


// Dyplomy zawodów - administrator i operator
Route::middleware([
    'auth:sanctum',
    \App\Http\Middleware\EnsureUserHasRole::class . ':admin,operator',
])->group(function () {
    Route::get('/events/{event}/diplomas', [
        \App\Http\Controllers\Api\EventDocumentController::class,
        'diplomaData'
    ]);

    Route::get('/events/{event}/diplomas/pdf', [
        \App\Http\Controllers\Api\EventDocumentController::class,
        'diplomaPdf'
    ]);
});
// SĘDZIOWIE I FUNKCJE SĘDZIOWSKIE
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin,operator',
])->group(function () {
    Route::get('/referees', [\App\Http\Controllers\Api\RefereeController::class, 'referees']);
    Route::get('/referee-functions', [\App\Http\Controllers\Api\RefereeController::class, 'functions']);

    // Obsada zawodów - administrator i operator
    Route::get('/events/{event}/referee-assignments', [
        \App\Http\Controllers\Api\RefereeController::class,
        'eventAssignments'
    ]);

    Route::post('/events/{event}/referee-assignments', [
        \App\Http\Controllers\Api\RefereeController::class,
        'storeAssignment'
    ]);

    Route::put('/events/{event}/referee-assignments/{assignment}', [
        \App\Http\Controllers\Api\RefereeController::class,
        'updateAssignment'
    ]);

    Route::delete('/events/{event}/referee-assignments/{assignment}', [
        \App\Http\Controllers\Api\RefereeController::class,
        'destroyAssignment'
    ]);
});

// Ewidencja sędziów i słownik funkcji - tylko administrator
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin',
])->group(function () {
    Route::post('/referees', [\App\Http\Controllers\Api\RefereeController::class, 'storeReferee']);
    Route::put('/referees/{referee}', [\App\Http\Controllers\Api\RefereeController::class, 'updateReferee']);
    Route::patch('/referees/{referee}/active', [\App\Http\Controllers\Api\RefereeController::class, 'setRefereeActive']);

    Route::post('/referee-functions', [\App\Http\Controllers\Api\RefereeController::class, 'storeFunction']);
    Route::put('/referee-functions/{refereeFunction}', [\App\Http\Controllers\Api\RefereeController::class, 'updateFunction']);
    Route::patch('/referee-functions/{refereeFunction}/active', [\App\Http\Controllers\Api\RefereeController::class, 'setFunctionActive']);
});

// RAPORTY I STATYSTYKI - administrator i operator
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin,operator',
])->prefix('reports')->group(function () {
    Route::get('/', [
        \App\Http\Controllers\Api\ReportController::class,
        'index'
    ]);

    Route::get('/export/csv', [
        \App\Http\Controllers\Api\ReportController::class,
        'exportCsv'
    ]);

    Route::get('/export/pdf', [
        \App\Http\Controllers\Api\ReportController::class,
        'exportPdf'
    ]);
});

// PUBLICZNA TABLICA WYNIKÓW LIVE - BEZ LOGOWANIA
Route::get('/live/events', [
    \App\Http\Controllers\Api\LiveResultsController::class,
    'events'
]);

Route::get('/live/events/{event}', [
    \App\Http\Controllers\Api\LiveResultsController::class,
    'show'
]);


// ROZSTRZYGANIE REMISÓW W WYNIKACH - ADMINISTRATOR I OPERATOR
Route::middleware([
    'auth:sanctum',
    \App\Http\Middleware\EnsureUserHasRole::class . ':admin,operator',
])->group(function () {
    Route::get('/events/{event}/results/tie-groups', [
        \App\Http\Controllers\Api\EventDocumentController::class,
        'resultsTieGroups'
    ]);

    Route::put('/events/{event}/results/tie-order', [
        \App\Http\Controllers\Api\EventDocumentController::class,
        'saveResultsTieOrder'
    ]);
});

// PULPIT – administrator i operator
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin,operator',
])->prefix('dashboard')->group(function () {
    Route::get('/', [DashboardController::class, 'index']);
    Route::get('/search', [DashboardController::class, 'search']);
    Route::post('/notifications/{key}/dismiss', [
        DashboardController::class,
        'dismissNotification',
    ]);
});

Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin,operator',
])->group(function () {
    Route::get('/events/{event}/manual-entry-options', [
        \App\Http\Controllers\Api\ManualResultController::class,
        'options',
    ]);

    Route::post('/events/{event}/manual-entries', [
        \App\Http\Controllers\Api\ManualResultController::class,
        'store',
    ]);
});

// PUBLICZNE ARCHIWUM KOMUNIKATÓW - BEZ LOGOWANIA
Route::get('/public/announcements', [
    \App\Http\Controllers\Api\EventDocumentController::class,
    'publicAnnouncements',
]);


use App\Http\Controllers\Api\EventLicenseVerificationController;

// Weryfikacja online: administrator i operator.
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin,operator',
])->group(function () {
    Route::post(
        '/events/{event}/license-verification',
        [EventLicenseVerificationController::class, 'verify']
    );
});

// Ręczne potwierdzenie: wyłącznie administrator.
Route::middleware([
    'auth:sanctum',
    EnsureUserHasRole::class . ':admin',
])->group(function () {
    Route::post(
        '/events/{event}/license-manual-confirmation',
        [EventLicenseVerificationController::class, 'manual']
    );
});
 
// Biblioteka szablonów dyplomów — tylko administrator.
Route::middleware([
    'auth:sanctum',
    \App\Http\Middleware\EnsureUserHasRole::class . ':admin',
])->group(function () {
    Route::get('/diploma-templates', [\App\Http\Controllers\Api\DiplomaTemplateController::class, 'index']);
    Route::post('/diploma-templates', [\App\Http\Controllers\Api\DiplomaTemplateController::class, 'store']);
    Route::get('/diploma-templates/{template}', [\App\Http\Controllers\Api\DiplomaTemplateController::class, 'show']);
    Route::put('/diploma-templates/{template}', [\App\Http\Controllers\Api\DiplomaTemplateController::class, 'update']);
    Route::delete('/diploma-templates/{template}', [\App\Http\Controllers\Api\DiplomaTemplateController::class, 'destroy']);
});

// Odczyt i przypisanie szablonu do zawodów — administrator i operator.
Route::middleware([
    'auth:sanctum',
    \App\Http\Middleware\EnsureUserHasRole::class . ':admin,operator',
])->group(function () {
    Route::get('/events/{event}/diploma-template', [\App\Http\Controllers\Api\DiplomaTemplateController::class, 'eventTemplate']);
    Route::put('/events/{event}/diploma-template', [\App\Http\Controllers\Api\DiplomaTemplateController::class, 'saveEventTemplate']);
});


// IMPORT ZAWODNIKOW - TYLKO ADMINISTRATOR
Route::middleware([
    'auth:sanctum',
    \App\Http\Middleware\EnsureUserHasRole::class . ':admin',
])->prefix('admin')->group(function () {
    Route::post('/athlete-import/preview', [
        \App\Http\Controllers\Api\AthleteImportController::class,
        'preview',
    ])->middleware('throttle:20,1');

    Route::post('/athlete-import/import', [
        \App\Http\Controllers\Api\AthleteImportController::class,
        'store',
    ])->middleware('throttle:10,1');
});
