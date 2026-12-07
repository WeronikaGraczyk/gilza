<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class ScorecardPrint extends Model {
    protected $guarded = ['id'];
    protected $casts = ['is_duplicate' => 'boolean', 'printed_at' => 'datetime'];
    public function scorecard() { return $this->belongsTo(Scorecard::class); }
    public function printedBy() { return $this->belongsTo(User::class, 'printed_by'); }
}