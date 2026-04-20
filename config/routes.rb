Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    namespace :v1 do
      resources :users, only: [ :create ]
      resources :rooms, only: [ :index, :create, :destroy ] do
        resources :messages, only: [ :index, :create ]
        resources :events, only: [ :index ]
        post :leave, on: :member
      end
    end
  end
end
