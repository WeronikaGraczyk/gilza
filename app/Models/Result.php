<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Result extends Model {
    protected $guarded = ['id'];
    protected $casts = ['entered_at' => 'datetime'];
    public function eventStart() { return $this->belongsTo(EventStart::class); }
    public function enteredBy() { return $this->belongsTo(User::class, 'entered_by'); }
    public function series() { return $this->hasMany(ResultSeries::class); }
}