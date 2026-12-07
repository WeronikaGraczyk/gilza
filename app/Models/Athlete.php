<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Athlete extends Model {
    protected $guarded = ['id'];
    protected $casts = ['is_active' => 'boolean'];
    public function club() { return $this->belongsTo(Club::class); }
    public function registrations() { return $this->hasMany(EventRegistration::class); }
    public function licenseConfirmations() { return $this->hasMany(EventLicenseConfirmation::class); }
    public function memberships() { return $this->hasMany(ClubMembership::class); }
}