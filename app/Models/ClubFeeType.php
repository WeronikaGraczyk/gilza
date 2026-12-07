<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClubFeeType extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public function prices()
    {
        return $this->hasMany(ClubFeePrice::class);
    }

    public function payments()
    {
        return $this->hasMany(ClubMembershipPayment::class);
    }
}