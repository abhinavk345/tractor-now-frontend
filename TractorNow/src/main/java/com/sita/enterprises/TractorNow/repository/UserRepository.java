package com.sita.enterprises.TractorNow.repository;

import com.sita.enterprises.TractorNow.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository
        extends JpaRepository<User, Long> {

    Optional<User> findByMobile(String mobile);

    Optional<User> findByEmail(String email);

    Optional<User> findByEmailOrMobile(String email, String mobile);

    Optional<User> findByGoogleSub(String googleSub);

    boolean existsByMobile(String mobile);

    boolean existsByEmail(String email);

    boolean existsByMobileAndIdNot(String mobile, Long id);
    boolean existsByEmailAndIdNot(String email, Long id);

    boolean existsByGoogleSub(String googleSub);

}