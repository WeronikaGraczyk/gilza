<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Event extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'start_date' => 'date',
        'end_date' => 'date',
        'is_active' => 'boolean',
    ];

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function eventCompetitions()
    {
        return $this->hasMany(EventCompetition::class);
    }

    public function refereeAssignments()
    {
        return $this->hasMany(EventRefereeAssignment::class);
    }

    public function registrations()
    {
        return $this->hasMany(EventRegistration::class);
    }

    public function licenseConfirmations()
    {
        return $this->hasMany(EventLicenseConfirmation::class);
    }

    public function documentVersions()
    {
        return $this->hasMany(EventDocumentVersion::class);
    }
}