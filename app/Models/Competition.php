<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Competition extends Model {
    protected $guarded = ['id'];
    protected $casts = ['is_active' => 'boolean'];
    public function eventCompetitions() { return $this->hasMany(EventCompetition::class); }
}