// user go

func (product) ProductUseCase(page int , limit int) { 

	ctx, cancel := context.WithCancel(ReqCtx)
	defer cancel()

	result, err = product.userRepository.GetEntriesByLimit(ctx, &contract.ProductUseRepositoryLimit{...params})


	countRow, err = product.userRepository.CountEntries(ctx, &contract.ProductUseRepositoryLimit{...params}) 

	// error handling
	
	

	return  &contract.PaginateContract {
		data : product.paginateMapper(result),
		totalPage : countRow / page,
		pageSize : limit, 
		page : page,
	}
}

func (product) ProductUseCase(page int , limit int) { 

	ctx, cancel := context.WithCancel(ReqCtx)
	defer cancel()

	result, err = product.userRepository.GetEntriesByLimit(ctx, &contract.ProductUseRepositoryLimit{...params})


	countRow, err = product.userRepository.CountEntries(ctx, &contract.ProductUseRepositoryLimit{...params}) 

	// error handling
	
	

	return  paginateMapper({
		data : product.paginateMapper(result),
		countRow : countRow,
		pageSize : limit, 
		page : page,
	}}
}