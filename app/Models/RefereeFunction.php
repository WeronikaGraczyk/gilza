<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class RefereeFunction extends Model {
    protected $guarded = ['id'];
    protected $casts = ['show_on_first_page' => 'boolean', 'is_active' => 'boolean'];
    public function assignments() { return $this->hasMany(EventRefereeAssignment::class); }
}