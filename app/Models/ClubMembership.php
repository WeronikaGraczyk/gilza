<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class ClubMembership extends Model {
    protected $guarded = ['id'];
    protected $casts = [
        'joined_at' => 'date',
        'left_at' => 'date',
        'is_active' => 'boolean',
    ];
    public function club() { return $this->belongsTo(Club::class); }
    public function athlete() { return $this->belongsTo(Athlete::class); }
    public function payments() { return $this->hasMany(ClubMembershipPayment::class); }
}