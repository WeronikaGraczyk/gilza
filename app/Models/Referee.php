<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Referee extends Model {
    protected $guarded = ['id'];
    protected $casts = ['is_active' => 'boolean'];
    public function assignments() { return $this->hasMany(EventRefereeAssignment::class); }
}