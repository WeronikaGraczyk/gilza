<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Competition extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'is_active' => 'boolean',
        'shots_count' => 'integer',
        'scored_shots' => 'integer',
        'max_points_per_series' => 'integer',
        'max_x10_per_series' => 'integer',
        'time_limit_seconds' => 'integer',
        'price_cents' => 'integer',
    ];

    public function eventCompetitions()
    {
        return $this->hasMany(EventCompetition::class);
    }
}