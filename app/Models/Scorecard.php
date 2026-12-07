<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Scorecard extends Model {
    protected $guarded = ['id'];
    protected $casts = ['is_printed' => 'boolean', 'first_printed_at' => 'datetime'];
    public function eventStart() { return $this->belongsTo(EventStart::class); }
    public function prints() { return $this->hasMany(ScorecardPrint::class); }
}