Rails.application.routes.draw do
  resources :comments do
    resources :replies, only: [:create]
  end
  resources :reviews do
    resources :replies, only: [:create]
  end
  resources :replies, only: [:update, :destroy]
  resources :cart_items, only: [:index, :create, :update, :destroy]
  resources :orders, only: [:index, :create, :update] do
    get :confirm_payment, on: :collection
    patch :cancel, on: :member
    patch :items, on: :member, action: :update_items
    patch :address, on: :member, action: :update_address
  end
  resources :users, only: [:create]
  resources :baked_goods do
    resources :reviews
    get :photo, on: :member
  end
  resources :blogs do
    resources :comments
    get :photo, on: :member
  end
  
  namespace :admin do
    resources :orders, only: [:index, :update]
    resources :checkouts, only: [:index]
  end

  post '/stripe/webhook', to: 'stripe_webhooks#create'

  post '/signup', to: 'users#create'
  get 'me', to: 'users#me'
  post 'login', to: 'sessions#create'
  delete 'logout', to: 'sessions#destroy'
  # Routing logic: fallback requests for React Router.
  # Leave this here to help deploy your app later!
  get "*path", to: "fallback#index", constraints: ->(req) { !req.xhr? && req.format.html? }
end
