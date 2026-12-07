<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Club extends Model {
    protected $guarded = ['id'];
    public function athletes() { return $this->hasMany(Athlete::class); }
    public function memberships() { return $this->hasMany(ClubMembership::class); }
}