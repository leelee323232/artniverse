<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Creator extends Model
{
    protected function casts(): array
    {
        return [
            'super_subscription' => 'array',
        ];
    }
}
