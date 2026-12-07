<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClubFeePrice extends Model
{
    protected $guarded = ['id'];

    public function feeType()
    {
        return $this->belongsTo(ClubFeeType::class, 'club_fee_type_id');
    }
}