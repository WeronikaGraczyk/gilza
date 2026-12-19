<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class ResultSeries extends Model {
    protected $guarded = ['id'];
    public function result() { return $this->belongsTo(Result::class); }
} 