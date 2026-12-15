<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Publiczne komunikaty zawodow - tylko opublikowane wersje
Route::get('/public/events/{event}/document', [\App\Http\Controllers\Api\EventDocumentController::class, 'publicLatest']);
Route::get('/public/events/{event}/document/versions', [\App\Http\Controllers\Api\EventDocumentController::class, 'publicVersions']);
Route::get('/public/events/{event}/document/versions/{version}', [\App\Http\Controllers\Api\EventDocumentController::class, 'publicVersion']);

// Publiczna tablica wyników LIVE
Route::get('/live', function () {
    return view('live');
});

Route::get('/komunikaty', function () {
    return view('announcements');
});
