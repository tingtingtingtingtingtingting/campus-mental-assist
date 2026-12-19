package com.campus.mental.common.api;

import com.baomidou.mybatisplus.core.metadata.IPage;

import java.util.List;
import java.util.function.Function;

public record PageResult<T>(List<T> items, long page, long pageSize, long total) {

    public static <E, T> PageResult<T> from(IPage<E> source, Function<E, T> mapper) {
        List<T> items = source.getRecords().stream().map(mapper).toList();
        return new PageResult<>(items, source.getCurrent(), source.getSize(), source.getTotal());
    }
}
