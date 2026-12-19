<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DiplomaTemplate extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'layout' => 'array',
        'is_system' => 'boolean',
    ];
}
