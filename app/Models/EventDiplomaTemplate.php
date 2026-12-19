<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EventDiplomaTemplate extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'template_snapshot' => 'array',
    ];
}
